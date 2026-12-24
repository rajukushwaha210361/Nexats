import mongoose from 'mongoose';

const isValidOptionalHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const submissionSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: [true, 'taskId is required'],
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'studentId is required'],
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
    liveUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Live URL must be a valid http(s) URL',
      },
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'File URL must be a valid http(s) URL',
      },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'resubmit'],
      default: 'pending',
    },
    marks: {
      type: Number,
      default: null,
      min: [0, 'Marks cannot be negative'],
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
    attempt: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  {
    timestamps: true,
  },
);

submissionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Submission = mongoose.model('Submission', submissionSchema);

export default Submission;
