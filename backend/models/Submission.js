const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    fileName: { type: String, required: true },
    originalFileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number, required: true },
    fileType: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'approved', 'rejected', 'needs_revision'],
      default: 'pending',
    },
    lecturer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewDate: { type: Date, default: null },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

submissionSchema.index({ student: 1, createdAt: -1 });
submissionSchema.index({ status: 1 });

module.exports = mongoose.model('Submission', submissionSchema);
