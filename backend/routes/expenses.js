const express = require('express');
const { body, validationResult } = require('express-validator');
const Expense = require('../models/Expense');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   GET /api/expenses
// @desc    Get all expenses for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { project, client, category, startDate, endDate, billable, invoiced } = req.query;
    const query = { user: req.user.id };

    if (project) query.project = project;
    if (client) query.client = client;
    if (category) query.category = category;
    if (billable !== undefined) query.billable = billable === 'true';
    if (invoiced !== undefined) query.invoiced = invoiced === 'true';
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const expenses = await Expense.find(query)
      .populate('project', 'name')
      .populate('client', 'name')
      .sort({ date: -1 });

    res.json({ success: true, expenses });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/expenses/:id
// @desc    Get single expense
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, user: req.user.id })
      .populate('project', 'name')
      .populate('client', 'name');
    
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    res.json({ success: true, expense });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/expenses
// @desc    Create new expense
// @access  Private
router.post('/', [
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('date').optional().isISO8601().withMessage('Date must be valid')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // If project is provided, verify it belongs to user and get client
    if (req.body.project) {
      const project = await Project.findOne({ _id: req.body.project, user: req.user.id });
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }
      req.body.client = project.client;
    }

    const expense = await Expense.create({
      ...req.body,
      user: req.user.id
    });

    const populatedExpense = await Expense.findById(expense._id)
      .populate('project', 'name')
      .populate('client', 'name');

    res.status(201).json({ success: true, expense: populatedExpense });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/expenses/:id
// @desc    Update expense
// @access  Private
router.put('/:id', async (req, res) => {
  try {
    let expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    if (expense.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    expense = await Expense.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('project', 'name').populate('client', 'name');

    res.json({ success: true, expense });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/expenses/:id
// @desc    Delete expense
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    if (expense.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await expense.deleteOne();

    res.json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

