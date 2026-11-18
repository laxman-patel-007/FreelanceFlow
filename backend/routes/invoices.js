const express = require('express');
const { body, validationResult } = require('express-validator');
const Invoice = require('../models/Invoice');
const TimeEntry = require('../models/TimeEntry');
const Expense = require('../models/Expense');
const Client = require('../models/Client');
const Project = require('../models/Project');
const PDFDocument = require('pdfkit');
const { protect } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// All routes are protected
router.use(protect);

// Generate invoice number
const generateInvoiceNumber = async () => {
  const count = await Invoice.countDocuments();
  return `INV-${String(count + 1).padStart(6, '0')}`;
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

    // Update overdue invoices
    for (let invoice of invoices) {
      if (invoice.status === 'sent' && invoice.dueDate < new Date() && invoice.paidAmount < invoice.total) {
        invoice.status = 'overdue';
        invoice.calculateLateFee();
        await invoice.save();
      }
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
    const invoice = await Invoice.findOne({ _id: req.params.id, user: req.user.id })
      .populate('client', 'name email phone company address taxId')
      .populate('project', 'name')
      .populate('timeEntries')
      .populate('expenses');
    
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Update overdue status
    if (invoice.status === 'sent' && invoice.dueDate < new Date() && invoice.paidAmount < invoice.total) {
      invoice.status = 'overdue';
      invoice.calculateLateFee();
      await invoice.save();
    }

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
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify client belongs to user
    const client = await Client.findOne({ _id: req.body.client, user: req.user.id });
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const invoiceNumber = await generateInvoiceNumber();
    
    // Calculate totals
    const items = req.body.items || [];
    const subtotal = items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const taxAmount = subtotal * (req.body.taxRate || 0) / 100;
    const discount = req.body.discount || 0;
    const total = subtotal + taxAmount - discount;

    const invoice = await Invoice.create({
      ...req.body,
      user: req.user.id,
      invoiceNumber,
      subtotal,
      taxAmount,
      total,
      currency: req.body.currency || req.user.currency || 'USD'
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
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice || invoice.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const { timeEntryIds } = req.body;
    const timeEntries = await TimeEntry.find({
      _id: { $in: timeEntryIds },
      user: req.user.id,
      invoiced: false
    });

    if (timeEntries.length === 0) {
      return res.status(400).json({ message: 'No valid time entries found' });
    }

    // Create invoice items from time entries
    const items = timeEntries.map(entry => ({
      description: entry.description,
      quantity: entry.hours,
      rate: entry.hourlyRate,
      amount: entry.hours * entry.hourlyRate
    }));

    const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
    const taxAmount = subtotal * (invoice.taxRate || 0) / 100;
    const total = subtotal + taxAmount - (invoice.discount || 0);

    invoice.items = items;
    invoice.subtotal = subtotal;
    invoice.taxAmount = taxAmount;
    invoice.total = total;
    invoice.timeEntries = timeEntryIds;

    // Mark time entries as invoiced
    await TimeEntry.updateMany(
      { _id: { $in: timeEntryIds } },
      { invoiced: true, invoice: invoice._id }
    );

    await invoice.save();

    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('client', 'name email')
      .populate('timeEntries');

    res.json({ success: true, invoice: populatedInvoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/invoices/:id
// @desc    Update invoice
// @access  Private
router.put('/:id', async (req, res) => {
  try {
    let invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (invoice.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    // Recalculate totals if items changed
    if (req.body.items) {
      const subtotal = req.body.items.reduce((sum, item) => sum + (item.amount || 0), 0);
      const taxAmount = subtotal * (req.body.taxRate || invoice.taxRate || 0) / 100;
      const discount = req.body.discount || invoice.discount || 0;
      req.body.subtotal = subtotal;
      req.body.taxAmount = taxAmount;
      req.body.total = subtotal + taxAmount - discount;
    }

    invoice = await Invoice.findByIdAndUpdate(req.params.id, req.body, {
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
    const invoice = await Invoice.findOne({ _id: req.params.id, user: req.user.id })
      .populate('client', 'name email phone company address')
      .populate('user', 'name companyName address phone taxId');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Update overdue status and late fees
    if (invoice.status === 'sent' && invoice.dueDate < new Date() && invoice.paidAmount < invoice.total) {
      invoice.status = 'overdue';
      invoice.calculateLateFee();
      await invoice.save();
    }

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
    doc.fontSize(10).text(invoice.user.name || '');
    if (invoice.user.companyName) doc.text(invoice.user.companyName);
    if (invoice.user.address) {
      if (invoice.user.address.street) doc.text(invoice.user.address.street);
      if (invoice.user.address.city) doc.text(`${invoice.user.address.city}, ${invoice.user.address.state || ''} ${invoice.user.address.zipCode || ''}`);
    }
    if (invoice.user.phone) doc.text(`Phone: ${invoice.user.phone}`);
    doc.moveDown();

    // To (Client)
    doc.fontSize(14).text('To:', { continued: false });
    doc.fontSize(10).text(invoice.client.name);
    if (invoice.client.company) doc.text(invoice.client.company);
    if (invoice.client.address) {
      if (invoice.client.address.street) doc.text(invoice.client.address.street);
      if (invoice.client.address.city) doc.text(`${invoice.client.address.city}, ${invoice.client.address.state || ''} ${invoice.client.address.zipCode || ''}`);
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

    // Table header
    doc.fontSize(10);
    doc.text('Description', 50, doc.y);
    doc.text('Qty', 350, doc.y);
    doc.text('Rate', 400, doc.y);
    doc.text('Amount', 450, doc.y, { align: 'right' });
    doc.moveDown(0.3);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.3);

    // Table rows
    invoice.items.forEach(item => {
      const startY = doc.y;
      doc.text(item.description || '', 50, startY, { width: 280 });
      doc.text(String(item.quantity || 0), 350, startY);
      doc.text(`${invoice.currency} ${(item.rate || 0).toFixed(2)}`, 400, startY);
      doc.text(`${invoice.currency} ${(item.amount || 0).toFixed(2)}`, 450, startY, { align: 'right' });
      doc.moveDown();
    });

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    // Totals
    doc.text(`Subtotal: ${invoice.currency} ${invoice.subtotal.toFixed(2)}`, { align: 'right' });
    if (invoice.taxRate > 0) {
      doc.text(`Tax (${invoice.taxRate}%): ${invoice.currency} ${invoice.taxAmount.toFixed(2)}`, { align: 'right' });
    }
    if (invoice.discount > 0) {
      doc.text(`Discount: ${invoice.currency} -${invoice.discount.toFixed(2)}`, { align: 'right' });
    }
    if (invoice.lateFee > 0) {
      doc.text(`Late Fee: ${invoice.currency} ${invoice.lateFee.toFixed(2)}`, { align: 'right' });
    }
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text(`Total: ${invoice.currency} ${invoice.total.toFixed(2)}`, { align: 'right' });
    doc.font('Helvetica').fontSize(10);

    if (invoice.paidAmount > 0) {
      doc.text(`Paid: ${invoice.currency} ${invoice.paidAmount.toFixed(2)}`, { align: 'right' });
      doc.text(`Balance Due: ${invoice.currency} ${(invoice.total - invoice.paidAmount).toFixed(2)}`, { align: 'right' });
    }

    doc.moveDown(2);

    // Notes and terms
    if (invoice.notes) {
      doc.fontSize(10).text('Notes:', { continued: false });
      doc.text(invoice.notes);
      doc.moveDown();
    }

    if (invoice.terms) {
      doc.fontSize(10).text('Terms:', { continued: false });
      doc.text(invoice.terms);
    }

    doc.end();
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/invoices/:id/status
// @desc    Update invoice status
// @access  Private
router.put('/:id/status', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice || invoice.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    invoice.status = req.body.status;
    if (req.body.status === 'paid' && !invoice.paidDate) {
      invoice.paidDate = new Date();
      invoice.paidAmount = invoice.total;
    }

    await invoice.save();

    res.json({ success: true, invoice });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/invoices/:id
// @desc    Delete invoice
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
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

