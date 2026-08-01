const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Submission = require('../models/Submission');
const Log = require('../models/Log');
const { protect, authorize } = require('../middleware/auth');
const writeLog = require('../config/logger');

const router = express.Router();

// All routes below require an authenticated administrator
router.use(protect, authorize('admin'));

// @route   GET /api/admin/users
// @desc    List all users, optionally filtered by role or search term
router.get('/users', async (req, res, next) => {
  try {
    const { role, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentNumber: { $regex: search, $options: 'i' } },
      ];
    }
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    next(err);
  }
});

// @route   POST /api/admin/users
// @desc    Admin creates a new user account (used for lecturer and admin accounts)
router.post(
  '/users',
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['student', 'lecturer', 'admin']).withMessage('Role must be student, lecturer, or admin'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const { firstName, lastName, email, password, role, studentNumber, phone } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ success: false, message: 'A user with that email already exists.' });
      }

      const user = await User.create({ firstName, lastName, email, password, role, studentNumber, phone });

      await writeLog({ userId: req.user._id, action: 'ADMIN_CREATE_USER', description: `Created ${role} account for ${email}`, req });

      res.status(201).json({ success: true, user: user.toSafeObject() });
    } catch (err) {
      next(err);
    }
  }
);

// @route   PUT /api/admin/users/:id
// @desc    Admin edits a user's role, status, or details
router.put('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { firstName, lastName, role, status, phone, studentNumber } = req.body;
    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (role) user.role = role;
    if (status) user.status = status;
    if (phone !== undefined) user.phone = phone;
    if (studentNumber !== undefined) user.studentNumber = studentNumber;

    await user.save();
    await writeLog({ userId: req.user._id, action: 'ADMIN_UPDATE_USER', description: `Updated user ${user.email}`, req });

    res.json({ success: true, user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
});

// @route   DELETE /api/admin/users/:id
// @desc    Admin deletes a user account
router.delete('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    await user.deleteOne();
    await writeLog({ userId: req.user._id, action: 'ADMIN_DELETE_USER', description: `Deleted user ${user.email}`, req });

    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/admin/reports/summary
// @desc    Departmental report: submission counts by status, users by role
router.get('/reports/summary', async (req, res, next) => {
  try {
    const [totalUsers, totalStudents, totalLecturers, totalSubmissions] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'lecturer' }),
      Submission.countDocuments(),
    ]);

    const statusBreakdown = await Submission.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const statusCounts = {
      pending: 0,
      under_review: 0,
      approved: 0,
      rejected: 0,
      needs_revision: 0,
    };
    statusBreakdown.forEach((row) => {
      statusCounts[row._id] = row.count;
    });

    res.json({
      success: true,
      report: {
        totalUsers,
        totalStudents,
        totalLecturers,
        totalSubmissions,
        statusCounts,
      },
    });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/admin/logs
// @desc    View recent system activity logs
router.get('/logs', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 100;
    const logs = await Log.find()
      .populate('user', 'firstName lastName email role')
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json({ success: true, count: logs.length, logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
