import mongoose from 'mongoose';

const internshipSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Internship title is required'],
      trim: true,
      maxlength: [160, 'Title must be at most 160 characters'],
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      trim: true,
      maxlength: [80, 'Domain must be at most 80 characters'],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    categorySlug: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    duration: {
      type: String,
      required: [true, 'Duration is required'],
      trim: true,
      maxlength: [60, 'Duration must be at most 60 characters'],
    },
    durationWeeks: {
      type: Number,
      default: 4,
      min: [1, 'Duration weeks must be at least 1'],
      max: [52, 'Duration weeks cannot exceed 52'],
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: [0, 'Fee cannot be negative'],
    },
    isFree: {
      type: Boolean,
      default: false,
    },
    syllabus: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

internshipSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Internship = mongoose.model('Internship', internshipSchema);

export default Internship;
