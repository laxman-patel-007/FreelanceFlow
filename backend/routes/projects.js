const express = require('express');
const { body } = require('express-validator');
const Project = require('../models/Project');
const Client = require('../models/Client');
const { protect } = require('../middleware/auth');
const {
  isValidObjectId,
  handleValidation,
  pickFields,
  normalizeOptionalValue,
  normalizeOptionalNumber
} = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_PROJECT_FIELDS = [
  'name',
  'client',
  'description',
  'hourlyRate',
  'budget',
  'startDate',
  'endDate',
  'status'
];

function sanitizeProjectPayload(bodyData) {
  const payload = pickFields(bodyData, ALLOWED_PROJECT_FIELDS);
  if ('hourlyRate' in payload) {
    payload.hourlyRate = normalizeOptionalNumber(payload.hourlyRate, 0);
  }
  if ('budget' in payload) {
    payload.budget = normalizeOptionalNumber(payload.budget, null);
  }
  if ('startDate' in payload) {
    payload.startDate = normalizeOptionalValue(payload.startDate);
  }
  if ('endDate' in payload) {
    payload.endDate = normalizeOptionalValue(payload.endDate);
  }
  return payload;
}

// All routes are protected
router.use(protect);

// @route   GET /api/projects
// @desc    Get all projects for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ user: req.user.id })
      .populate('client', 'name email')
      .sort({ createdAt: -1 });
    res.json({ success: true, projects });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/projects/:id
// @desc    Get single project
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Project not found' });
    }
    const project = await Project.findOne({ _id: req.params.id, user: req.user.id })
      .populate('client', 'name email phone company address');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    res.json({ success: true, project });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/projects
// @desc    Create new project
// @access  Private
router.post('/', [
  body('name').trim().notEmpty().withMessage('Project name is required'),
  body('client').notEmpty().withMessage('Client is required')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;

    if (!isValidObjectId(req.body.client)) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Verify client belongs to user
    const client = await Client.findOne({ _id: req.body.client, user: req.user.id });
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const payload = sanitizeProjectPayload(req.body);
    const project = await Project.create({
      ...payload,
      user: req.user.id
    });

    const populatedProject = await Project.findById(project._id)
      .populate('client', 'name email');

    res.status(201).json({ success: true, project: populatedProject });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/projects/:id
// @desc    Update project
// @access  Private
router.put('/:id', [
  body('name').optional().trim().notEmpty().withMessage('Project name cannot be empty')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Project not found' });
    }

    let project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Make sure user owns the project
    if (project.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const payload = sanitizeProjectPayload(req.body);
    if (payload.client) {
      if (!isValidObjectId(payload.client)) {
        return res.status(404).json({ message: 'Client not found' });
      }
      const client = await Client.findOne({ _id: payload.client, user: req.user.id });
      if (!client) {
        return res.status(404).json({ message: 'Client not found' });
      }
    }

    project = await Project.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    }).populate('client', 'name email');

    res.json({ success: true, project });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/projects/:id
// @desc    Delete project
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Project not found' });
    }
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Make sure user owns the project
    if (project.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await project.deleteOne();

    res.json({ success: true, message: 'Project deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

