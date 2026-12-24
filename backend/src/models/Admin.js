import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema(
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
      required: [true, 'Password is required'],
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
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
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
    collection: 'admins',
    timestamps: true,
  },
);

adminSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

adminSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

adminSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.role = 'admin';
    delete ret.password;
    delete ret.__v;
    if (ret.pendingEmailChange) delete ret.pendingEmailChange.otpHash;
    if (ret.pendingPhoneChange) delete ret.pendingPhoneChange.otpHash;
    return ret;
  },
});

const Admin = mongoose.model('Admin', adminSchema);

export default Admin;
