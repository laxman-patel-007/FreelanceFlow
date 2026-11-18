const express = require('express');
const { body, validationResult } = require('express-validator');
const Payment = require('../models/Payment');
const Invoice = require('../models/Invoice');
const { protect } = require('../middleware/auth');

const router = express.Router();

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
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('paymentDate').isISO8601().withMessage('Payment date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify invoice belongs to user
    const invoice = await Invoice.findOne({ _id: req.body.invoice, user: req.user.id });
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const payment = await Payment.create({
      ...req.body,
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
router.put('/:id', async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment || payment.user.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const oldAmount = payment.amount;
    payment.amount = req.body.amount || payment.amount;
    payment.paymentDate = req.body.paymentDate || payment.paymentDate;
    payment.paymentMethod = req.body.paymentMethod || payment.paymentMethod;
    payment.reference = req.body.reference || payment.reference;
    payment.notes = req.body.notes || payment.notes;

    await payment.save();

    // Update invoice paid amount
    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paidAmount = (invoice.paidAmount || 0) - oldAmount + payment.amount;
      if (invoice.paidAmount >= invoice.total) {
        invoice.status = 'paid';
        invoice.paidDate = payment.paymentDate;
      } else if (invoice.paidAmount > 0) {
        invoice.status = invoice.dueDate < new Date() ? 'overdue' : 'sent';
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

