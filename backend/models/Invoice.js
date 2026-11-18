const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
  description: String,
  quantity: Number,
  rate: Number,
  amount: Number
});

const invoiceSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  client: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  invoiceNumber: {
    type: String,
    required: true,
    unique: true
  },
  issueDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  dueDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'],
    default: 'draft'
  },
  items: [invoiceItemSchema],
  subtotal: {
    type: Number,
    default: 0
  },
  taxRate: {
    type: Number,
    default: 0
  },
  taxAmount: {
    type: Number,
    default: 0
  },
  discount: {
    type: Number,
    default: 0
  },
  lateFee: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    required: true,
    default: 0
  },
  currency: {
    type: String,
    default: 'USD'
  },
  notes: String,
  terms: String,
  paidAmount: {
    type: Number,
    default: 0
  },
  paidDate: Date,
  timeEntries: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TimeEntry'
  }],
  expenses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Expense'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Calculate late fee if overdue
invoiceSchema.methods.calculateLateFee = function(lateFeeRate = 0.01) {
  if (this.dueDate < new Date() && this.paidAmount < this.total) {
    const daysOverdue = Math.floor((new Date() - this.dueDate) / (1000 * 60 * 60 * 24));
    if (daysOverdue > 0) {
      const outstandingAmount = this.total - this.paidAmount;
      // Calculate late fee: percentage per day (default 1% per day, capped at 30 days)
      const effectiveDays = Math.min(daysOverdue, 30);
      this.lateFee = outstandingAmount * lateFeeRate * effectiveDays;
      this.total = this.subtotal + this.taxAmount - this.discount + this.lateFee;
      if (this.status !== 'paid' && this.status !== 'cancelled') {
        this.status = 'overdue';
      }
      return this.lateFee;
    }
  }
  return 0;
};

module.exports = mongoose.model('Invoice', invoiceSchema);

