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

const taskSchema = new mongoose.Schema(
  {
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Internship',
      required: [true, 'Internship programId is required'],
    },
    weekNumber: {
      type: Number,
      required: [true, 'Week number is required'],
      min: [1, 'Week number must be at least 1'],
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [160, 'Title must be at most 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'Description must be at most 5000 characters'],
    },
    todoItems: {
      type: [String],
      default: [],
    },
    timeManagement: {
      type: String,
      trim: true,
      default: '',
      maxlength: [400, 'Time management guide must be at most 400 characters'],
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'Instructions must be at most 5000 characters'],
    },
    resourceUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Resource URL must be a valid http(s) URL',
      },
    },
    attachmentUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Attachment URL must be a valid http(s) URL',
      },
    },
    deadline: {
      type: Date,
      default: null,
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    maxMarks: {
      type: Number,
      default: 100,
      min: [1, 'Max marks must be at least 1'],
    },
  },
  {
    timestamps: true,
  },
);

taskSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Task = mongoose.model('Task', taskSchema);

export default Task;
