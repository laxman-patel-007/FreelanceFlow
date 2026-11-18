const express = require('express');
const { body, validationResult } = require('express-validator');
const TimeEntry = require('../models/TimeEntry');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   GET /api/time-entries
// @desc    Get all time entries for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { project, client, startDate, endDate, invoiced } = req.query;
    const query = { user: req.user.id };

    if (project) query.project = project;
    if (client) query.client = client;
    if (invoiced !== undefined) query.invoiced = invoiced === 'true';
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const timeEntries = await TimeEntry.find(query)
      .populate('project', 'name')
      .populate('client', 'name')
      .sort({ date: -1 });

    res.json({ success: true, timeEntries });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/time-entries/:id
// @desc    Get single time entry
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const timeEntry = await TimeEntry.findOne({ _id: req.params.id, user: req.user.id })
      .populate('project', 'name')
      .populate('client', 'name');
    
    if (!timeEntry) {
      return res.status(404).json({ message: 'Time entry not found' });
    }

    res.json({ success: true, timeEntry });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/time-entries
// @desc    Create new time entry
// @access  Private
router.post('/', [
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('hours').isFloat({ min: 0 }).withMessage('Hours must be a positive number'),
  body('project').notEmpty().withMessage('Project is required'),
  body('date').optional().isISO8601().withMessage('Date must be valid')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify project belongs to user
    const project = await Project.findOne({ _id: req.body.project, user: req.user.id });
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const timeEntry = await TimeEntry.create({
      ...req.body,
      user: req.user.id,
      client: project.client,
      hourlyRate: req.body.hourlyRate || project.hourlyRate || req.user.hourlyRate || 0
    });

    const populatedEntry = await TimeEntry.findById(timeEntry._id)
      .populate('project', 'name')
      .populate('client', 'name');

    res.status(201).json({ success: true, timeEntry: populatedEntry });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/time-entries/:id
// @desc    Update time entry
// @access  Private
router.put('/:id', async (req, res) => {
  try {
    let timeEntry = await TimeEntry.findById(req.params.id);

    if (!timeEntry) {
      return res.status(404).json({ message: 'Time entry not found' });
    }

    // Make sure user owns the time entry
    if (timeEntry.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    timeEntry = await TimeEntry.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('project', 'name').populate('client', 'name');

    res.json({ success: true, timeEntry });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/time-entries/:id
// @desc    Delete time entry
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    const timeEntry = await TimeEntry.findById(req.params.id);

    if (!timeEntry) {
      return res.status(404).json({ message: 'Time entry not found' });
    }

    // Make sure user owns the time entry
    if (timeEntry.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await timeEntry.deleteOne();

    res.json({ success: true, message: 'Time entry deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

