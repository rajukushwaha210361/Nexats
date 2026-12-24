import mongoose from 'mongoose';

const recoveryOtpSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    userRole: {
      type: String,
      enum: ['admin', 'employee', 'student'],
      default: 'student',
    },
    channel: {
      type: String,
      enum: ['email', 'mobile'],
      required: true,
    },
    identifier: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    cooldownUntil: {
      type: Date,
      required: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    resetTokenHash: {
      type: String,
      default: '',
    },
    resetTokenExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

recoveryOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

const RecoveryOtp = mongoose.model('RecoveryOtp', recoveryOtpSchema);

export default RecoveryOtp;
