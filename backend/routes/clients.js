const express = require('express');
const { body } = require('express-validator');
const Client = require('../models/Client');
const { protect } = require('../middleware/auth');
const { isValidObjectId, handleValidation, pickFields } = require('../utils/routeHelpers');

const router = express.Router();
const ALLOWED_CLIENT_FIELDS = ['name', 'email', 'phone', 'company', 'address', 'taxId', 'notes', 'status'];

// All routes are protected
router.use(protect);

// @route   GET /api/clients
// @desc    Get all clients for current user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const clients = await Client.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, clients });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/clients/:id
// @desc    Get single client
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Client not found' });
    }
    const client = await Client.findOne({ _id: req.params.id, user: req.user.id });

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    res.json({ success: true, client });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/clients
// @desc    Create new client
// @access  Private
router.post('/', [
  body('name').trim().notEmpty().withMessage('Client name is required'),
  body('email').isEmail().withMessage('Please include a valid email')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;

    const payload = pickFields(req.body, ALLOWED_CLIENT_FIELDS);
    const client = await Client.create({
      ...payload,
      user: req.user.id
    });

    res.status(201).json({ success: true, client });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/clients/:id
// @desc    Update client
// @access  Private
router.put('/:id', [
  body('name').optional().trim().notEmpty().withMessage('Client name cannot be empty'),
  body('email').optional().isEmail().withMessage('Please include a valid email')
], async (req, res) => {
  try {
    if (handleValidation(req, res)) return;
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Client not found' });
    }

    let client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Make sure user owns the client
    if (client.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const payload = pickFields(req.body, ALLOWED_CLIENT_FIELDS);
    client = await Client.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    });

    res.json({ success: true, client });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/clients/:id
// @desc    Delete client
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Client not found' });
    }
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Make sure user owns the client
    if (client.user.toString() !== req.user.id) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    await client.deleteOne();

    res.json({ success: true, message: 'Client deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

