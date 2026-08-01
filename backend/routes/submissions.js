const express = require('express');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const Submission = require('../models/Submission');
const Feedback = require('../models/Feedback');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const writeLog = require('../config/logger');

const router = express.Router();

// @route   POST /api/submissions
// @desc    Student submits a new project document
router.post(
  '/',
  protect,
  authorize('student'),
  upload.single('file'),
  [
    body('title').trim().notEmpty().withMessage('Project title is required'),
    body('description').trim().notEmpty().withMessage('Project description is required'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Please attach a project file (PDF, DOC, DOCX, or ZIP).' });
      }

      const { title, description } = req.body;

      const submission = await Submission.create({
        student: req.user._id,
        title,
        description,
        fileName: req.file.filename,
        originalFileName: req.file.originalname,
        filePath: req.file.path,
        fileSize: req.file.size,
        fileType: path.extname(req.file.originalname).toLowerCase(),
        status: 'pending',
      });

      await writeLog({ userId: req.user._id, action: 'SUBMIT_PROJECT', description: `Submitted "${title}"`, req });

      res.status(201).json({ success: true, submission });
    } catch (err) {
      next(err);
    }
  }
);

// @route   GET /api/submissions
// @desc    List submissions. Students see only their own; lecturers/admins see all (with filters).
router.get('/', protect, async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (req.user.role === 'student') {
      filter.student = req.user._id;
    }

    if (status) filter.status = status;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const submissions = await Submission.find(filter)
      .populate('student', 'firstName lastName studentNumber email')
      .populate('lecturer', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: submissions.length, submissions });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/submissions/:id
// @desc    Get a single submission with its feedback history
router.get('/:id', protect, async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('student', 'firstName lastName studentNumber email')
      .populate('lecturer', 'firstName lastName email');

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }

    if (req.user.role === 'student' && String(submission.student._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot view another student\'s submission.' });
    }

    const feedback = await Feedback.find({ submission: submission._id })
      .populate('lecturer', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.json({ success: true, submission, feedback });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/submissions/:id/download
// @desc    Download the submitted file
router.get('/:id/download', protect, async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }

    if (req.user.role === 'student' && String(submission.student) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot download another student\'s submission.' });
    }

    if (!fs.existsSync(submission.filePath)) {
      return res.status(404).json({ success: false, message: 'The file for this submission could not be found on the server.' });
    }

    res.download(submission.filePath, submission.originalFileName);
  } catch (err) {
    next(err);
  }
});

// @route   PUT /api/submissions/:id
// @desc    Student edits/resubmits a pending or needs-revision submission (optionally with a new file)
router.put(
  '/:id',
  protect,
  authorize('student'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const submission = await Submission.findById(req.params.id);
      if (!submission) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(404).json({ success: false, message: 'Submission not found.' });
      }
      if (String(submission.student) !== String(req.user._id)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(403).json({ success: false, message: 'You cannot edit another student\'s submission.' });
      }
      if (!['pending', 'needs_revision'].includes(submission.status)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ success: false, message: 'Only pending or needs-revision submissions can be edited.' });
      }

      const { title, description } = req.body;
      if (title) submission.title = title;
      if (description) submission.description = description;

      if (req.file) {
        const oldPath = submission.filePath;
        submission.fileName = req.file.filename;
        submission.originalFileName = req.file.originalname;
        submission.filePath = req.file.path;
        submission.fileSize = req.file.size;
        submission.fileType = path.extname(req.file.originalname).toLowerCase();
        submission.version += 1;
        submission.status = 'pending';
        if (fs.existsSync(oldPath)) fs.unlink(oldPath, () => {});
      }

      await submission.save();
      await writeLog({ userId: req.user._id, action: 'RESUBMIT_PROJECT', description: `Updated "${submission.title}"`, req });

      res.json({ success: true, submission });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
