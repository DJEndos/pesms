const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true },
    lecturer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true },
    decision: {
      type: String,
      enum: ['approved', 'rejected', 'needs_revision'],
      required: true,
    },
  },
  { timestamps: true }
);

feedbackSchema.index({ submission: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
