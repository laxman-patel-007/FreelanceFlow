const express = require('express');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const TimeEntry = require('../models/TimeEntry');
const Expense = require('../models/Expense');
const { protect } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   GET /api/reports/earnings
// @desc    Get earnings report
// @access  Private
router.get('/earnings', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { user: req.user.id };

    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate);
      if (endDate) query.paymentDate.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query);
    const totalEarnings = payments.reduce((sum, p) => sum + p.amount, 0);

    // Group by month
    const monthlyEarnings = {};
    payments.forEach(payment => {
      const month = moment(payment.paymentDate).format('YYYY-MM');
      monthlyEarnings[month] = (monthlyEarnings[month] || 0) + payment.amount;
    });

    res.json({
      success: true,
      report: {
        totalEarnings,
        monthlyEarnings,
        paymentCount: payments.length
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/reports/tax-estimate
// @desc    Get tax estimate
// @access  Private
router.get('/tax-estimate', async (req, res) => {
  try {
    const { year, taxRate } = req.query;
    const yearToUse = year || moment().year();
    const taxRateToUse = parseFloat(taxRate) || 0.25; // Default 25%

    const startDate = new Date(`${yearToUse}-01-01`);
    const endDate = new Date(`${yearToUse}-12-31`);

    // Get all payments for the year
    const payments = await Payment.find({
      user: req.user.id,
      paymentDate: { $gte: startDate, $lte: endDate }
    });

    const totalEarnings = payments.reduce((sum, p) => sum + p.amount, 0);

    // Get expenses for the year
    const expenses = await Expense.find({
      user: req.user.id,
      date: { $gte: startDate, $lte: endDate }
    });

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    // Calculate taxable income and tax estimate
    const taxableIncome = totalEarnings - totalExpenses;
    const estimatedTax = taxableIncome * taxRateToUse;

    res.json({
      success: true,
      report: {
        year: yearToUse,
        totalEarnings,
        totalExpenses,
        taxableIncome,
        taxRate: taxRateToUse * 100,
        estimatedTax,
        afterTaxIncome: taxableIncome - estimatedTax
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/reports/time-summary
// @desc    Get time tracking summary
// @access  Private
router.get('/time-summary', async (req, res) => {
  try {
    const { startDate, endDate, project } = req.query;
    const query = { user: req.user.id };

    if (project) query.project = project;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const timeEntries = await TimeEntry.find(query)
      .populate('project', 'name')
      .populate('client', 'name');

    const totalHours = timeEntries.reduce((sum, entry) => sum + entry.hours, 0);
    const billableHours = timeEntries
      .filter(entry => entry.billable)
      .reduce((sum, entry) => sum + entry.hours, 0);

    // Group by project
    const projectHours = {};
    timeEntries.forEach(entry => {
      const projectName = entry.project?.name || 'No Project';
      projectHours[projectName] = (projectHours[projectName] || 0) + entry.hours;
    });

    res.json({
      success: true,
      report: {
        totalHours,
        billableHours,
        nonBillableHours: totalHours - billableHours,
        projectHours,
        entryCount: timeEntries.length
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/reports/invoice-summary
// @desc    Get invoice summary
// @access  Private
router.get('/invoice-summary', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { user: req.user.id };

    if (startDate || endDate) {
      query.issueDate = {};
      if (startDate) query.issueDate.$gte = new Date(startDate);
      if (endDate) query.issueDate.$lte = new Date(endDate);
    }

    const invoices = await Invoice.find(query);

    const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total, 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + (inv.paidAmount || 0), 0);
    const totalOutstanding = totalInvoiced - totalPaid;

    const statusCounts = {
      draft: invoices.filter(inv => inv.status === 'draft').length,
      sent: invoices.filter(inv => inv.status === 'sent').length,
      paid: invoices.filter(inv => inv.status === 'paid').length,
      overdue: invoices.filter(inv => inv.status === 'overdue').length
    };

    // Calculate overdue amount
    const overdueInvoices = invoices.filter(inv => inv.status === 'overdue');
    const totalOverdue = overdueInvoices.reduce((sum, inv) => {
      return sum + (inv.total - (inv.paidAmount || 0));
    }, 0);

    res.json({
      success: true,
      report: {
        totalInvoiced,
        totalPaid,
        totalOutstanding,
        totalOverdue,
        statusCounts,
        invoiceCount: invoices.length
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

