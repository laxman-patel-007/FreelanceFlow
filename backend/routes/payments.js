const express = require('express');
const { body } = require('express-validator');
const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
const { protect } = require('../middleware/auth');
const { isValidObjectId, handleValidation, pickFields, normalizeOptionalNumber } = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_PAYMENT_FIELDS = ['invoice', 'amount', 'paymentDate', 'paymentMethod', 'reference', 'notes'];

// All routes are protected
router.use(protect);

// @route   GET /api/payments
// @desc    Get all payments for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { invoice, client, startDate, endDate } = req.query;
    const query = { user: req.user.id };

    if (invoice) query.invoice = invoice;
    if (client) query.client = client;
    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate);
      if (endDate) query.paymentDate.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query)
      .populate('invoice', 'invoiceNumber total')
      .populate('client', 'name')
      .sort({ paymentDate: -1 });

    res.json({ success: true, payments });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/payments/:id
// @desc    Get single payment
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    const payment = await Payment.findOne({ _id: req.params.id, user: req.user.id })
      .populate('invoice', 'invoiceNumber total')
      .populate('client', 'name email');

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    res.json({ success: true, payment });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/payments
// @desc    Create new payment
// @access  Private
router.post('/', [
  body('invoice').notEmpty().withMessage('Invoice is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('paymentDate').isISO8601().withMessage('Payment date is required')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.body.invoice)) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Verify invoice belongs to user
    const invoice = await Invoice.findOne({ _id: req.body.invoice, user: req.user.id });
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const payload = pickFields(req.body, ALLOWED_PAYMENT_FIELDS);
    payload.amount = normalizeOptionalNumber(payload.amount, 0);

    const payment = await Payment.create({
      ...payload,
      user: req.user.id,
      client: invoice.client
    });

    // Update invoice paid amount
    invoice.paidAmount = (invoice.paidAmount || 0) + payment.amount;
    if (invoice.paidAmount >= invoice.total) {
      invoice.status = 'paid';
      invoice.paidDate = payment.paymentDate;
    }
    await invoice.save();

    const populatedPayment = await Payment.findById(payment._id)
      .populate('invoice', 'invoiceNumber total')
      .populate('client', 'name');

    res.status(201).json({ success: true, payment: populatedPayment });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/payments/:id
// @desc    Update payment
// @access  Private
router.put('/:id', [
  body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment || payment.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const oldAmount = payment.amount;
    const nextAmount = normalizeOptionalNumber(req.body.amount);
    if (nextAmount !== null) payment.amount = nextAmount;
    if (req.body.paymentDate !== undefined) payment.paymentDate = req.body.paymentDate;
    if (req.body.paymentMethod !== undefined) payment.paymentMethod = req.body.paymentMethod;
    if (req.body.reference !== undefined) payment.reference = req.body.reference;
    if (req.body.notes !== undefined) payment.notes = req.body.notes;

    await payment.save();

    // Update invoice paid amount
    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paidAmount = Math.max(0, (invoice.paidAmount || 0) - oldAmount + payment.amount);
      if (invoice.paidAmount >= invoice.total) {
        invoice.status = 'paid';
        invoice.paidDate = payment.paymentDate;
      } else {
        invoice.status = invoice.dueDate < new Date() ? 'overdue' : 'sent';
        invoice.paidDate = null;
      }
      await invoice.save();
    }

    const populatedPayment = await Payment.findById(payment._id)
      .populate('invoice', 'invoiceNumber total')
      .populate('client', 'name');

    res.json({ success: true, payment: populatedPayment });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/payments/:id
// @desc    Delete payment
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    const payment = await Payment.findById(req.params.id);
    if (!payment || payment.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paidAmount = Math.max(0, (invoice.paidAmount || 0) - payment.amount);
      if (invoice.paidAmount < invoice.total) {
        invoice.status = invoice.dueDate < new Date() ? 'overdue' : 'sent';
        invoice.paidDate = null;
      }
      await invoice.save();
    }

    await payment.deleteOne();

    res.json({ success: true, message: 'Payment deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

