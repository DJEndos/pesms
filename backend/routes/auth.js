const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const writeLog = require('../config/logger');
const { protect } = require('../middleware/auth');

const router = express.Router();

const signToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @route   POST /api/auth/register
// @desc    Register a new student account (lecturers/admins are created by an administrator)
router.post(
  '/register',
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('studentNumber').trim().notEmpty().withMessage('Student number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const { firstName, lastName, email, studentNumber, password, phone } = req.body;

      const existing = await User.findOne({ $or: [{ email }, { studentNumber }] });
      if (existing) {
        return res.status(409).json({ success: false, message: 'An account with that email or student number already exists.' });
      }

      const user = await User.create({
        firstName,
        lastName,
        email,
        studentNumber,
        password,
        phone,
        role: 'student',
      });

      await writeLog({ userId: user._id, action: 'REGISTER', description: 'Student account created', req });

      const token = signToken(user);
      res.status(201).json({ success: true, token, user: user.toSafeObject() });
    } catch (err) {
      next(err);
    }
  }
);

// @route   POST /api/auth/login
// @desc    Log in and receive a JWT
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+password');

      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Incorrect email or password.' });
      }

      if (user.status === 'suspended') {
        return res.status(403).json({ success: false, message: 'Your account has been suspended. Contact the department administrator.' });
      }

      await writeLog({ userId: user._id, action: 'LOGIN', description: `${user.role} logged in`, req });

      const token = signToken(user);
      res.json({ success: true, token, user: user.toSafeObject() });
    } catch (err) {
      next(err);
    }
  }
);

// @route   GET /api/auth/me
// @desc    Get the currently logged-in user's profile
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user.toSafeObject() });
});

// @route   PUT /api/auth/me
// @desc    Update the current user's profile (name and phone only)
router.put(
  '/me',
  protect,
  [
    body('firstName').optional().trim().notEmpty().withMessage('First name cannot be empty'),
    body('lastName').optional().trim().notEmpty().withMessage('Last name cannot be empty'),
    body('phone').optional().trim(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const { firstName, lastName, phone } = req.body;
      if (firstName) req.user.firstName = firstName;
      if (lastName) req.user.lastName = lastName;
      if (phone !== undefined) req.user.phone = phone;

      await req.user.save();
      await writeLog({ userId: req.user._id, action: 'PROFILE_UPDATE', description: 'User updated profile', req });

      res.json({ success: true, user: req.user.toSafeObject() });
    } catch (err) {
      next(err);
    }
  }
);

// @route   PUT /api/auth/me/password
// @desc    Change the current user's password
router.put(
  '/me/password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const user = await User.findById(req.user._id).select('+password');
      const { currentPassword, newPassword } = req.body;

      if (!(await user.comparePassword(currentPassword))) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }

      user.password = newPassword;
      await user.save();
      await writeLog({ userId: user._id, action: 'PASSWORD_CHANGE', description: 'User changed password', req });

      res.json({ success: true, message: 'Password updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
