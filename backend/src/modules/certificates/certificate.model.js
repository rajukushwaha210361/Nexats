import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    certId: {
      type: String,
      required: [true, 'Certificate ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      maxlength: [120, 'Student name must be at most 120 characters'],
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      trim: true,
      maxlength: [80, 'Domain must be at most 80 characters'],
    },
    programTitle: {
      type: String,
      required: [true, 'Program title is required'],
      trim: true,
      maxlength: [160, 'Program title must be at most 160 characters'],
    },
    issueDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['valid', 'revoked'],
      default: 'valid',
    },
    githubUrl: {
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
        message: 'GitHub URL must be a valid http(s) URL',
      },
    },
    enrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enrollment',
      default: null,
    },
    qrCodeDataUrl: {
      type: String,
      default: '',
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Public serializer deliberately excludes personal email/phone and internal references
certificateSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    certId: this.certId,
    studentName: this.studentName,
    domain: this.domain,
    programTitle: this.programTitle,
    issueDate: this.issueDate,
    status: this.status,
    githubUrl: this.githubUrl || '',
    qrCodeDataUrl: this.qrCodeDataUrl || '',
  };
};

certificateSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Certificate = mongoose.model('Certificate', certificateSchema);

export default Certificate;
