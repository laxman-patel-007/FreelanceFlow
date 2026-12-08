const express = require('express');
const { body } = require('express-validator');
const TimeEntry = require('../models/TimeEntry');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');
const { isValidObjectId, handleValidation, pickFields, normalizeOptionalNumber } = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_TIME_FIELDS = ['project', 'description', 'hours', 'date', 'hourlyRate', 'billable'];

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
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Time entry not found' });
    }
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
  body('hours').isFloat({ gt: 0 }).withMessage('Hours must be greater than 0'),
  body('project').notEmpty().withMessage('Project is required'),
  body('date').optional().isISO8601().withMessage('Date must be valid')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.body.project)) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Verify project belongs to user
    const project = await Project.findOne({ _id: req.body.project, user: req.user.id });
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const payload = pickFields(req.body, ALLOWED_TIME_FIELDS);
    payload.hours = Number(payload.hours);
    const hourlyRate = normalizeOptionalNumber(payload.hourlyRate);

    const timeEntry = await TimeEntry.create({
      ...payload,
      user: req.user.id,
      client: project.client,
      hourlyRate: hourlyRate ?? project.hourlyRate ?? req.user.hourlyRate ?? 0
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
router.put('/:id', [
  body('hours').optional().isFloat({ gt: 0 }).withMessage('Hours must be greater than 0')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Time entry not found' });
    }

    let timeEntry = await TimeEntry.findById(req.params.id);

    if (!timeEntry) {
      return res.status(404).json({ message: 'Time entry not found' });
    }

    // Make sure user owns the time entry
    if (timeEntry.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const payload = pickFields(req.body, ALLOWED_TIME_FIELDS);
    if (payload.project) {
      if (!isValidObjectId(payload.project)) {
        return res.status(404).json({ message: 'Project not found' });
      }
      const project = await Project.findOne({ _id: payload.project, user: req.user.id });
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }
      payload.client = project.client;
    }

    timeEntry = await TimeEntry.findByIdAndUpdate(req.params.id, payload, {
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
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Time entry not found' });
    }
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

