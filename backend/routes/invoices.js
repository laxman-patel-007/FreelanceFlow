const express = require('express');
const { body } = require('express-validator');
const Invoice = require('../models/Invoice');
const TimeEntry = require('../models/TimeEntry');
const Expense = require('../models/Expense');
const Client = require('../models/Client');
const Project = require('../models/Project');
const PDFDocument = require('pdfkit');
const { protect } = require('../middleware/auth');
const moment = require('moment');
const {
  isValidObjectId,
  handleValidation,
  pickFields,
  normalizeOptionalValue,
  normalizeOptionalNumber
} = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_INVOICE_FIELDS = [
  'client',
  'project',
  'issueDate',
  'dueDate',
  'status',
  'items',
  'taxRate',
  'discount',
  'currency',
  'notes',
  'terms'
];
const VALID_INVOICE_STATUSES = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];

// All routes are protected
router.use(protect);

// Generate unique sequential invoice number even after deletions
const generateInvoiceNumber = async () => {
  const latest = await Invoice.findOne({ invoiceNumber: /^INV-\d+$/ })
    .sort({ invoiceNumber: -1 })
    .select('invoiceNumber');
  const nextSeq = latest ? parseInt(latest.invoiceNumber.replace('INV-', ''), 10) + 1 : 1;
  return `INV-${String(nextSeq).padStart(6, '0')}`;
};

// Normalize line items and calculate subtotal, tax, and grand total
const computeInvoiceTotals = (rawItems = [], taxRate = 0, discount = 0, lateFee = 0) => {
  const items = (Array.isArray(rawItems) ? rawItems : []).map((item) => {
    const quantity = normalizeOptionalNumber(item.quantity, 0);
    const rate = normalizeOptionalNumber(item.rate, 0);
    const amount = item.amount !== undefined && item.amount !== '' ? Number(item.amount) : quantity * rate;
    return {
      description: item.description || '',
      quantity,
      rate,
      amount: Number.isNaN(amount) ? 0 : amount
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const safeTaxRate = normalizeOptionalNumber(taxRate, 0);
  const safeDiscount = normalizeOptionalNumber(discount, 0);
  const safeLateFee = normalizeOptionalNumber(lateFee, 0);
  const taxAmount = (subtotal * safeTaxRate) / 100;
  const total = subtotal + taxAmount - safeDiscount + safeLateFee;
  return { items, subtotal, taxRate: safeTaxRate, taxAmount, discount: safeDiscount, total };
};

// Mark overdue invoices and compute late fee if past due
const syncOverdueStatus = async (invoice) => {
  if (invoice.status === 'sent' && invoice.dueDate < new Date() && invoice.paidAmount < invoice.total) {
    invoice.status = 'overdue';
    invoice.calculateLateFee();
    await invoice.save();
  }
};

// @route   GET /api/invoices
// @desc    Get all invoices for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { status, client, startDate, endDate } = req.query;
    const query = { user: req.user.id };

    if (status) query.status = status;
    if (client) query.client = client;
    if (startDate || endDate) {
      query.issueDate = {};
      if (startDate) query.issueDate.$gte = new Date(startDate);
      if (endDate) query.issueDate.$lte = new Date(endDate);
    }

    const invoices = await Invoice.find(query)
      .populate('client', 'name email company')
      .populate('project', 'name')
      .sort({ issueDate: -1 });

    for (const invoice of invoices) {
      await syncOverdueStatus(invoice);
    }

    res.json({ success: true, invoices });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/invoices/:id
// @desc    Get single invoice
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const invoice = await Invoice.findOne({ _id: req.params.id, user: req.user.id })
      .populate('client', 'name email phone company address taxId')
      .populate('project', 'name')
      .populate('timeEntries')
      .populate('expenses');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    await syncOverdueStatus(invoice);

    res.json({ success: true, invoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/invoices
// @desc    Create new invoice
// @access  Private
router.post('/', [
  body('client').notEmpty().withMessage('Client is required'),
  body('dueDate').isISO8601().withMessage('Due date is required')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.body.client)) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Verify client belongs to user
    const client = await Client.findOne({ _id: req.body.client, user: req.user.id });
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const payload = pickFields(req.body, ALLOWED_INVOICE_FIELDS);
    payload.project = normalizeOptionalValue(payload.project);
    if (payload.project) {
      if (!isValidObjectId(payload.project)) {
        return res.status(404).json({ message: 'Project not found' });
      }
      const project = await Project.findOne({ _id: payload.project, user: req.user.id });
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }
    }

    const invoiceNumber = await generateInvoiceNumber();
    const totals = computeInvoiceTotals(payload.items, payload.taxRate, payload.discount);

    const invoice = await Invoice.create({
      ...payload,
      ...totals,
      user: req.user.id,
      invoiceNumber,
      currency: payload.currency || req.user.currency || 'USD'
    });

    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('client', 'name email')
      .populate('project', 'name');

    res.status(201).json({ success: true, invoice: populatedInvoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/invoices/:id/generate-from-time
// @desc    Generate invoice from time entries
// @access  Private
router.post('/:id/generate-from-time', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice || invoice.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const { timeEntryIds } = req.body;
    const timeEntries = await TimeEntry.find({
      _id: { $in: timeEntryIds || [] },
      user: req.user.id,
      invoiced: false
    });

    if (timeEntries.length === 0) {
      return res.status(400).json({ message: 'No valid time entries found' });
    }

    const rawItems = timeEntries.map(entry => ({
      description: entry.description,
      quantity: entry.hours,
      rate: entry.hourlyRate,
      amount: entry.hours * entry.hourlyRate
    }));

    const totals = computeInvoiceTotals(rawItems, invoice.taxRate, invoice.discount, invoice.lateFee);
    invoice.items = totals.items;
    invoice.subtotal = totals.subtotal;
    invoice.taxAmount = totals.taxAmount;
    invoice.total = totals.total;
    invoice.timeEntries = timeEntries.map(e => e._id);

    await TimeEntry.updateMany(
      { _id: { $in: invoice.timeEntries } },
      { invoiced: true, invoice: invoice._id }
    );

    await invoice.save();

    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('client', 'name email')
      .populate('project', 'name')
      .populate('timeEntries');

    res.json({ success: true, invoice: populatedInvoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/invoices/:id
// @desc    Update invoice
// @access  Private
router.put('/:id', [
  body('dueDate').optional().isISO8601().withMessage('Due date must be valid')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    let invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (invoice.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const payload = pickFields(req.body, ALLOWED_INVOICE_FIELDS);
    if (payload.client) {
      if (!isValidObjectId(payload.client)) {
        return res.status(404).json({ message: 'Client not found' });
      }
      const client = await Client.findOne({ _id: payload.client, user: req.user.id });
      if (!client) {
        return res.status(404).json({ message: 'Client not found' });
      }
    }
    if ('project' in payload) {
      payload.project = normalizeOptionalValue(payload.project);
      if (payload.project) {
        if (!isValidObjectId(payload.project)) {
          return res.status(404).json({ message: 'Project not found' });
        }
        const project = await Project.findOne({ _id: payload.project, user: req.user.id });
        if (!project) {
          return res.status(404).json({ message: 'Project not found' });
        }
      }
    }

    // Recalculate totals whenever items, taxRate, or discount change
    if (payload.items !== undefined || payload.taxRate !== undefined || payload.discount !== undefined) {
      const nextItems = payload.items !== undefined ? payload.items : invoice.items;
      const nextTaxRate = payload.taxRate !== undefined ? payload.taxRate : invoice.taxRate;
      const nextDiscount = payload.discount !== undefined ? payload.discount : invoice.discount;
      const totals = computeInvoiceTotals(nextItems, nextTaxRate, nextDiscount, invoice.lateFee);
      Object.assign(payload, totals);
    }

    invoice = await Invoice.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    }).populate('client', 'name email').populate('project', 'name');

    res.json({ success: true, invoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/invoices/:id/pdf
// @desc    Generate PDF for invoice
// @access  Private
router.get('/:id/pdf', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const invoice = await Invoice.findOne({ _id: req.params.id, user: req.user.id })
      .populate('client', 'name email phone company address')
      .populate('user', 'name companyName address phone taxId');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    await syncOverdueStatus(invoice);

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice-${invoice.invoiceNumber}.pdf`);

    doc.pipe(res);

    // Header
    doc.fontSize(20).text('INVOICE', { align: 'right' });
    doc.fontSize(12).text(`Invoice #: ${invoice.invoiceNumber}`, { align: 'right' });
    doc.moveDown();

    // From (User/Freelancer)
    doc.fontSize(14).text('From:', { continued: false });
    doc.fontSize(10).text(invoice.user?.name || '');
    if (invoice.user?.companyName) doc.text(invoice.user.companyName);
    if (invoice.user?.address) {
      if (invoice.user.address.street) doc.text(invoice.user.address.street);
      if (invoice.user.address.city) {
        doc.text(`${invoice.user.address.city}, ${invoice.user.address.state || ''} ${invoice.user.address.zipCode || ''}`.trim());
      }
    }
    if (invoice.user?.phone) doc.text(`Phone: ${invoice.user.phone}`);
    doc.moveDown();

    // To (Client)
    doc.fontSize(14).text('To:', { continued: false });
    doc.fontSize(10).text(invoice.client?.name || 'Client');
    if (invoice.client?.company) doc.text(invoice.client.company);
    if (invoice.client?.address) {
      if (invoice.client.address.street) doc.text(invoice.client.address.street);
      if (invoice.client.address.city) {
        doc.text(`${invoice.client.address.city}, ${invoice.client.address.state || ''} ${invoice.client.address.zipCode || ''}`.trim());
      }
    }
    doc.moveDown();

    // Invoice details
    doc.fontSize(10);
    doc.text(`Issue Date: ${moment(invoice.issueDate).format('MMMM DD, YYYY')}`);
    doc.text(`Due Date: ${moment(invoice.dueDate).format('MMMM DD, YYYY')}`);
    doc.text(`Status: ${invoice.status.toUpperCase()}`);
    doc.moveDown();

    // Items table
    doc.fontSize(12).text('Items:', { continued: false });
    doc.moveDown(0.5);

    // Table header (align all columns on the same y baseline)
    const headerY = doc.y;
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Description', 50, headerY, { width: 280 });
    doc.text('Qty', 340, headerY, { width: 50, align: 'right' });
    doc.text('Rate', 395, headerY, { width: 70, align: 'right' });
    doc.text('Amount', 470, headerY, { width: 80, align: 'right' });
    doc.font('Helvetica');
    doc.y = headerY + 16;
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.y += 6;

    // Table rows
    invoice.items.forEach(item => {
      const startY = doc.y;
      doc.text(item.description || '', 50, startY, { width: 280 });
      const descEndY = doc.y;
      doc.text(String(item.quantity || 0), 340, startY, { width: 50, align: 'right' });
      doc.text(`${invoice.currency} ${(item.rate || 0).toFixed(2)}`, 395, startY, { width: 70, align: 'right' });
      doc.text(`${invoice.currency} ${(item.amount || 0).toFixed(2)}`, 470, startY, { width: 80, align: 'right' });
      doc.y = Math.max(descEndY, startY + 16) + 4;
    });

    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    // Totals
    doc.text(`Subtotal: ${invoice.currency} ${invoice.subtotal.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    if (invoice.taxRate > 0) {
      doc.text(`Tax (${invoice.taxRate}%): ${invoice.currency} ${invoice.taxAmount.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    }
    if (invoice.discount > 0) {
      doc.text(`Discount: ${invoice.currency} -${invoice.discount.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    }
    if (invoice.lateFee > 0) {
      doc.text(`Late Fee: ${invoice.currency} ${invoice.lateFee.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    }
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text(`Total: ${invoice.currency} ${invoice.total.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    doc.font('Helvetica').fontSize(10);

    if (invoice.paidAmount > 0) {
      doc.text(`Paid: ${invoice.currency} ${invoice.paidAmount.toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
      doc.text(`Balance Due: ${invoice.currency} ${(invoice.total - invoice.paidAmount).toFixed(2)}`, 50, doc.y, { width: 500, align: 'right' });
    }

    doc.moveDown(2);

    // Notes and terms
    if (invoice.notes) {
      doc.fontSize(10).text('Notes:', 50, doc.y, { continued: false });
      doc.text(invoice.notes);
      doc.moveDown();
    }

    if (invoice.terms) {
      doc.fontSize(10).text('Terms:', 50, doc.y, { continued: false });
      doc.text(invoice.terms);
    }

    doc.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: 'Server error', error: error.message });
    }
  }
});

// @route   PUT /api/invoices/:id/status
// @desc    Update invoice status
// @access  Private
router.put('/:id/status', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const { status } = req.body;
    if (!VALID_INVOICE_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid invoice status' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice || invoice.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    invoice.status = status;
    if (status === 'paid' && !invoice.paidDate) {
      invoice.paidDate = new Date();
      invoice.paidAmount = invoice.total;
    }

    await invoice.save();

    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('client', 'name email company')
      .populate('project', 'name');

    res.json({ success: true, invoice: populatedInvoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/invoices/:id
// @desc    Delete invoice
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice || invoice.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Unmark time entries and expenses
    if (invoice.timeEntries.length > 0) {
      await TimeEntry.updateMany(
        { _id: { $in: invoice.timeEntries } },
        { invoiced: false, invoice: null }
      );
    }

    if (invoice.expenses.length > 0) {
      await Expense.updateMany(
        { _id: { $in: invoice.expenses } },
        { invoiced: false, invoice: null }
      );
    }

    await invoice.deleteOne();

    res.json({ success: true, message: 'Invoice deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

