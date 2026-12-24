import mongoose from 'mongoose';

const jobApplicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    fullName: { type: String, required: true, trim: true },
    applicantEmail: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    portfolioUrl: { type: String, trim: true, default: '' },
    linkedinUrl: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, required: true, trim: true },
    resumePublicId: { type: String, trim: true, default: '' },
    coverNote: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['applied', 'shortlisted', 'interview', 'rejected', 'hired'],
      default: 'applied',
    },
    reviewerNotes: { type: String, trim: true, default: '' },
    candidateMessage: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

jobApplicationSchema.index({ jobId: 1, userId: 1 }, { unique: true });
jobApplicationSchema.index({ status: 1 });
jobApplicationSchema.index({ userId: 1, createdAt: -1 });

const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);

export default JobApplication;
