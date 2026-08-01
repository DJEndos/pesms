const express = require('express');
const { body, validationResult } = require('express-validator');
const Feedback = require('../models/Feedback');
const Submission = require('../models/Submission');
const { protect, authorize } = require('../middleware/auth');
const writeLog = require('../config/logger');

const router = express.Router();

const statusMap = {
  approved: 'approved',
  rejected: 'rejected',
  needs_revision: 'needs_revision',
};

// @route   POST /api/feedback/:submissionId
// @desc    Lecturer provides feedback and a decision on a submission
router.post(
  '/:submissionId',
  protect,
  authorize('lecturer', 'admin'),
  [
    body('content').trim().notEmpty().withMessage('Feedback content is required'),
    body('decision')
      .isIn(['approved', 'rejected', 'needs_revision'])
      .withMessage('Decision must be approved, rejected, or needs_revision'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, message: errors.array()[0].msg });
      }

      const submission = await Submission.findById(req.params.submissionId);
      if (!submission) {
        return res.status(404).json({ success: false, message: 'Submission not found.' });
      }

      const { content, decision } = req.body;

      const feedback = await Feedback.create({
        submission: submission._id,
        lecturer: req.user._id,
        content,
        decision,
      });

      submission.status = statusMap[decision];
      submission.lecturer = req.user._id;
      submission.reviewDate = new Date();
      await submission.save();

      await writeLog({
        userId: req.user._id,
        action: 'PROVIDE_FEEDBACK',
        description: `Reviewed "${submission.title}" as ${decision}`,
        req,
      });

      res.status(201).json({ success: true, feedback, submission });
    } catch (err) {
      next(err);
    }
  }
);

// @route   GET /api/feedback/:submissionId
// @desc    Get all feedback entries for a submission
router.get('/:submissionId', protect, async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.submissionId);
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }
    if (req.user.role === 'student' && String(submission.student) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot view feedback for another student\'s submission.' });
    }

    const feedback = await Feedback.find({ submission: submission._id })
      .populate('lecturer', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.json({ success: true, feedback });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
