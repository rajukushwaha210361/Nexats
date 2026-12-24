import mongoose from 'mongoose';

const isValidHttpUrl = (value) => {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isValidOptionalHttpUrl = (value) => {
  if (!value) return true;
  return isValidHttpUrl(value);
};

const weeklyLinkSchema = new mongoose.Schema(
  {
    weekNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    linkedinUrl: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: isValidHttpUrl,
        message: 'Each weekly LinkedIn link must be a valid http(s) URL',
      },
    },
  },
  { _id: false },
);

const finalSubmissionSchema = new mongoose.Schema(
  {
    enrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enrollment',
      required: [true, 'enrollmentId is required'],
      unique: true,
    },
    internshipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Internship',
      required: [true, 'internshipId is required'],
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'studentId is required'],
    },
    weeklyLinks: {
      type: [weeklyLinkSchema],
      default: [],
    },
    githubUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'GitHub URL must be a valid http(s) URL',
      },
    },
    liveDemoUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Live Demo URL must be a valid http(s) URL',
      },
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1500, 'Notes must be at most 1500 characters'],
    },
    status: {
      type: String,
      enum: ['pending_review', 'approved', 'changes_requested'],
      default: 'pending_review',
    },
    feedback: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Feedback must be at most 2000 characters'],
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

finalSubmissionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const FinalSubmission = mongoose.model('FinalSubmission', finalSubmissionSchema);

export default FinalSubmission;
