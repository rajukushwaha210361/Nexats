import mongoose from 'mongoose';
import { BRAND_NAME } from '../constants/brand.js';

const ctaSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: '' },
    link: { type: String, trim: true, default: '/' },
  },
  { _id: false },
);

const heroSchema = new mongoose.Schema(
  {
    badge: { type: String, trim: true, default: BRAND_NAME },
    headline: { type: String, trim: true, default: '' },
    subheadline: { type: String, trim: true, default: '' },
    primaryCta: { type: ctaSchema, default: () => ({ label: 'Explore Internships', link: '/internships' }) },
    secondaryCta: { type: ctaSchema, default: () => ({ label: 'Verify Certificate', link: '/verify' }) },
  },
  { _id: false },
);

const trustStatSchema = new mongoose.Schema(
  {
    value: { type: String, trim: true, required: true },
    label: { type: String, trim: true, required: true },
    sublabel: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: 'sparkles' },
  },
  { _id: false },
);

const itServiceSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, required: true },
    tagline: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, required: true },
    deliverables: { type: [String], default: [] },
    timeline: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: 'globe' },
    link: { type: String, trim: true, default: '/services' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const howItWorksSchema = new mongoose.Schema(
  {
    stepNumber: { type: String, trim: true, required: true },
    title: { type: String, trim: true, required: true },
    description: { type: String, trim: true, required: true },
    icon: { type: String, trim: true, default: 'check' },
  },
  { _id: false },
);

const whyChooseSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, required: true },
    description: { type: String, trim: true, required: true },
    icon: { type: String, trim: true, default: 'shield' },
  },
  { _id: false },
);

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    role: { type: String, trim: true, default: '' },
    companyOrCollege: { type: String, trim: true, default: '' },
    message: { type: String, trim: true, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    avatar: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, trim: true, required: true },
    answer: { type: String, trim: true, required: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const homeContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'home' },
    hero: { type: heroSchema, default: () => ({}) },
    trustStats: { type: [trustStatSchema], default: [] },
    itServices: { type: [itServiceSchema], default: [] },
    howItWorks: { type: [howItWorksSchema], default: [] },
    whyChooseNexa: { type: [whyChooseSchema], default: [] },
    testimonials: { type: [testimonialSchema], default: [] },
    faqs: { type: [faqSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true },
);

homeContentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const HomeContent = mongoose.model('HomeContent', homeContentSchema);

export default HomeContent;
