import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name for certificate is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [120, 'Full name must be at most 120 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      minlength: [7, 'Please provide a valid phone number'],
      maxlength: [20, 'Phone number must be at most 20 characters'],
    },
    portfolioUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (value) => {
          if (!value) return true;
          try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'GitHub/Portfolio URL must be a valid http(s) URL',
      },
    },
    itemType: {
      type: String,
      required: [true, 'Item type is required'],
      enum: ['internship', 'product'],
    },
    internship: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Internship',
      default: null,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    itemTitle: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['upi_manual', 'gateway'],
      default: 'upi_manual',
    },
    utrNumber: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      match: [/^\d{12}$/, 'UTR / Transaction ID must be exactly 12 digits'],
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    paymentSubmittedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'enrolled', 'in_progress', 'confirmed', 'completed', 'cancelled'],
      default: 'pending',
    },
    certificateStatus: {
      type: String,
      enum: ['locked', 'issued'],
      default: 'locked',
    },
    serviceDelivered: {
      type: Boolean,
      default: false,
    },
    deliveryStatus: {
      type: String,
      enum: ['undelivered', 'delivered'],
      default: 'undelivered',
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

enrollmentSchema.index(
  { user: 1, internship: 1 },
  {
    unique: true,
    partialFilterExpression: {
      itemType: 'internship',
      user: { $type: 'objectId' },
      internship: { $type: 'objectId' },
    },
  },
);

enrollmentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

export default Enrollment;
