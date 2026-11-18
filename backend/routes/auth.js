const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { createSampleDataForUser } = require('../utils/createSampleDataForUser');

const router = express.Router();

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Please include a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user exists
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create user
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: role || 'freelancer'
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', [
  body('email').isEmail().withMessage('Please include a valid email'),
  body('password').exists().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Check for user
    let user = await User.findOne({ email: normalizedEmail }).select('+password');

    // Fallback: auto-create demo users on login so sample credentials always work
    const demoUsers = {
      'alex@freelanceflow.test': {
        name: 'Alex Johnson',
        role: 'freelancer',
        hourlyRate: 75,
        currency: 'USD',
        companyName: 'AJ Creative Studio',
      },
      'maria@freelanceflow.test': {
        name: 'Maria Gomez',
        role: 'freelancer',
        hourlyRate: 60,
        currency: 'USD',
        companyName: 'MG Digital',
      },
    };

    if (!user && demoUsers[normalizedEmail] && password === 'Password123!') {
      const demoProfile = demoUsers[normalizedEmail];
      user = await User.create({
        name: demoProfile.name,
        email: normalizedEmail,
        password, // will be hashed by pre-save hook
        role: demoProfile.role,
        hourlyRate: demoProfile.hourlyRate,
        currency: demoProfile.currency,
        companyName: demoProfile.companyName,
      });
      // refetch with password selected
      user = await User.findById(user._id).select('+password');

      // also generate sample business data (clients, projects, etc.)
      await createSampleDataForUser(user);
    }

    // If this is one of the demo users and they have no sample data yet, create it
    if (user && demoUsers[normalizedEmail]) {
      await createSampleDataForUser(user);
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const fieldsToUpdate = {
      name: req.body.name,
      companyName: req.body.companyName,
      address: req.body.address,
      phone: req.body.phone,
      taxId: req.body.taxId,
      hourlyRate: req.body.hourlyRate,
      currency: req.body.currency
    };

    const user = await User.findByIdAndUpdate(
      req.user.id,
      fieldsToUpdate,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

