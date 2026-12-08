const express = require('express');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const TimeEntry = require('../models/TimeEntry');
const Expense = require('../models/Expense');
const { protect, authorize } = require('../middleware/auth');
const { isValidObjectId } = require('../utils/routeHelpers');
const moment = require('moment');

const router = express.Router();

// All routes are protected and admin only
router.use(protect);
router.use(authorize('admin'));

// @route   GET /api/admin/stats
// @desc    Get platform statistics
// @access  Private/Admin
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalFreelancers = await User.countDocuments({ role: 'freelancer' });
    const totalAdmins = await User.countDocuments({ role: 'admin' });

    const totalInvoices = await Invoice.countDocuments();
    const totalPayments = await Payment.countDocuments();
    const totalTimeEntries = await TimeEntry.countDocuments();
    const totalExpenses = await Expense.countDocuments();

    // Calculate total revenue
    const payments = await Payment.find();
    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);

    // Calculate total invoiced
    const invoices = await Invoice.find();
    const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total, 0);

    // Recent activity (last 30 days)
    const thirtyDaysAgo = moment().subtract(30, 'days').toDate();
    const recentUsers = await User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } });
    const recentInvoices = await Invoice.countDocuments({ createdAt: { $gte: thirtyDaysAgo } });
    const recentPayments = await Payment.countDocuments({ createdAt: { $gte: thirtyDaysAgo } });

    res.json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          freelancers: totalFreelancers,
          admins: totalAdmins,
          recent: recentUsers
        },
        invoices: {
          total: totalInvoices,
          totalAmount: totalInvoiced,
          recent: recentInvoices
        },
        payments: {
          total: totalPayments,
          totalRevenue: totalRevenue,
          recent: recentPayments
        },
        timeEntries: {
          total: totalTimeEntries
        },
        expenses: {
          total: totalExpenses
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users
// @access  Private/Admin
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/admin/users/:id
// @desc    Get single user details
// @access  Private/Admin
router.get('/users/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user's statistics
    const invoiceCount = await Invoice.countDocuments({ user: user._id });
    const paymentCount = await Payment.countDocuments({ user: user._id });
    const timeEntryCount = await TimeEntry.countDocuments({ user: user._id });

    const payments = await Payment.find({ user: user._id });
    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);

    res.json({
      success: true,
      user,
      stats: {
        invoices: invoiceCount,
        payments: paymentCount,
        timeEntries: timeEntryCount,
        totalRevenue
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

