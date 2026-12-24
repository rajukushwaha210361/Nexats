import bcrypt from 'bcryptjs';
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

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must be at most 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required() {
        return this.authProvider !== 'google';
      },
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: [20, 'Phone number must be at most 20 characters'],
    },
    avatar: {
      type: String,
      trim: true,
      default: '',
    },
    avatarPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    profilePicture: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Profile picture URL must be a valid http(s) URL',
      },
    },
    googleId: {
      type: String,
      trim: true,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    academic: {
      college: { type: String, trim: true, default: '', maxlength: 160 },
      university: { type: String, trim: true, default: '', maxlength: 160 },
      degree: { type: String, trim: true, default: '', maxlength: 100 },
      branch: { type: String, trim: true, default: '', maxlength: 100 },
      currentYear: { type: String, trim: true, default: '', maxlength: 30 },
      graduationYear: { type: String, trim: true, default: '', maxlength: 10 },
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: [400, 'Address must be at most 400 characters'],
    },
    socials: {
      githubUrl: {
        type: String,
        trim: true,
        default: '',
        validate: {
          validator: isValidOptionalHttpUrl,
          message: 'GitHub URL must be a valid http(s) URL',
        },
      },
      linkedinUrl: {
        type: String,
        trim: true,
        default: '',
        validate: {
          validator: isValidOptionalHttpUrl,
          message: 'LinkedIn URL must be a valid http(s) URL',
        },
      },
      portfolioUrl: {
        type: String,
        trim: true,
        default: '',
        validate: {
          validator: isValidOptionalHttpUrl,
          message: 'Portfolio URL must be a valid http(s) URL',
        },
      },
    },
    notificationPreferences: {
      emailUpdates: { type: Boolean, default: true },
      taskReminders: { type: Boolean, default: true },
      paymentAlerts: { type: Boolean, default: true },
      marketingEmails: { type: Boolean, default: false },
    },
    privacySettings: {
      showGithubOnCertificate: { type: Boolean, default: true },
      showProfileToMentors: { type: Boolean, default: true },
    },
    pendingEmailChange: {
      email: { type: String, lowercase: true, trim: true, default: '' },
      otpHash: { type: String, default: '', select: false },
      expiresAt: { type: Date, default: null },
    },
    pendingPhoneChange: {
      phone: { type: String, trim: true, default: '' },
      otpHash: { type: String, default: '', select: false },
      expiresAt: { type: Date, default: null },
    },
    accountStatus: {
      type: String,
      enum: ['active', 'deactivation_requested', 'deletion_requested'],
      default: 'active',
    },
    accountRequestReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Reason must be at most 500 characters'],
    },
    accountRequestedAt: {
      type: Date,
      default: null,
    },
    emailVerificationTokenHash: {
      type: String,
      default: '',
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      default: '',
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
    },
    loginHistory: {
      type: [
        {
          ip: { type: String, default: '' },
          userAgent: { type: String, default: '' },
          success: { type: Boolean, default: true },
          loggedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    collection: 'students',
    timestamps: true,
  },
);

studentSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

studentSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

studentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.role = 'student';
    delete ret.password;
    delete ret.__v;
    if (ret.pendingEmailChange) delete ret.pendingEmailChange.otpHash;
    if (ret.pendingPhoneChange) delete ret.pendingPhoneChange.otpHash;
    return ret;
  },
});

const Student = mongoose.model('Student', studentSchema);

export default Student;
