const express = require('express');
const { body } = require('express-validator');
const Expense = require('../models/Expense');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');
const {
  isValidObjectId,
  handleValidation,
  pickFields,
  normalizeOptionalValue,
  normalizeOptionalNumber
} = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_EXPENSE_FIELDS = ['project', 'description', 'amount', 'category', 'date', 'receipt', 'billable'];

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
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Expense not found' });
    }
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
    if (handleValidation(req, res)) return;

    const payload = pickFields(req.body, ALLOWED_EXPENSE_FIELDS);
    payload.project = normalizeOptionalValue(payload.project);
    payload.amount = normalizeOptionalNumber(payload.amount, 0);

    // If project is provided, verify it belongs to user and get client
    if (payload.project) {
      if (!isValidObjectId(payload.project)) {
        return res.status(404).json({ message: 'Project not found' });
      }
      const project = await Project.findOne({ _id: payload.project, user: req.user.id });
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }
      payload.client = project.client;
    } else {
      payload.client = null;
    }

    const expense = await Expense.create({
      ...payload,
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
router.put('/:id', [
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    let expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    if (expense.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const payload = pickFields(req.body, ALLOWED_EXPENSE_FIELDS);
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
        payload.client = project.client;
      } else {
        payload.client = null;
      }
    }
    if ('amount' in payload) {
      payload.amount = normalizeOptionalNumber(payload.amount, expense.amount);
    }

    expense = await Expense.findByIdAndUpdate(req.params.id, payload, {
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
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Expense not found' });
    }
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

