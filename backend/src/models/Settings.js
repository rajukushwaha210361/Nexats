import mongoose from 'mongoose';
import {
  BRAND_NAME,
  BRAND_SHORT_NAME,
  DOMAIN_URL,
  INFO_EMAIL,
  SUPPORT_EMAIL,
} from '../constants/brand.js';

const navLinkSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, required: true },
    to: { type: String, trim: true, required: true },
  },
  { _id: false },
);

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
    },
    companyName: { type: String, trim: true, default: BRAND_NAME },
    shortName: { type: String, trim: true, default: BRAND_SHORT_NAME },
    tagline: {
      type: String,
      trim: true,
      default: 'Virtual Internships, Digital Notes & IT Services',
    },
    description: {
      type: String,
      trim: true,
      default: `${BRAND_NAME} — Virtual internships, study notes, IT services, and instant QR-verifiable certificates.`,
    },
    logoUrl: { type: String, trim: true, default: '' },
    faviconUrl: { type: String, trim: true, default: '' },
    contact: {
      email: { type: String, trim: true, default: SUPPORT_EMAIL },
      supportEmail: { type: String, trim: true, default: SUPPORT_EMAIL },
      infoEmail: { type: String, trim: true, default: INFO_EMAIL },
      phone: { type: String, trim: true, default: '' },
      whatsapp: { type: String, trim: true, default: '910000000000' },
      address: { type: String, trim: true, default: 'India' },
      officeHours: { type: String, trim: true, default: 'Mon–Sat, 10:00 AM – 6:30 PM IST' },
    },
    socialLinks: {
      website: { type: String, trim: true, default: DOMAIN_URL },
      linkedin: { type: String, trim: true, default: '' },
      github: { type: String, trim: true, default: '' },
      instagram: { type: String, trim: true, default: '' },
      youtube: { type: String, trim: true, default: '' },
      twitter: { type: String, trim: true, default: '' },
    },
    footer: {
      description: {
        type: String,
        trim: true,
        default: `${BRAND_NAME} — Virtual internships, study notes, IT services, and instant QR-verifiable certificates.`,
      },
      copyrightText: {
        type: String,
        trim: true,
        default: `© ${new Date().getFullYear()} ${BRAND_NAME}. All rights reserved.`,
      },
      platformLinks: {
        type: [navLinkSchema],
        default: [
          { to: '/internships', label: 'Internships' },
          { to: '/notes', label: 'Notes & Kits' },
          { to: '/services', label: 'IT Services' },
          { to: '/verify', label: 'Verify Certificate' },
        ],
      },
      companyLinks: {
        type: [navLinkSchema],
        default: [
          { to: '/about', label: 'About' },
          { to: '/contact', label: 'Contact' },
          { to: '/careers', label: 'Careers' },
          { to: '/testimonials', label: 'Testimonials' },
          { to: '/faq', label: 'FAQ' },
        ],
      },
      legalLinks: {
        type: [navLinkSchema],
        default: [
          { to: '/terms', label: 'Terms & Conditions' },
          { to: '/privacy', label: 'Privacy Policy' },
          { to: '/refund-policy', label: 'Refund Policy' },
          { to: '/cancellation-policy', label: 'Cancellation Policy' },
          { to: '/delivery-policy', label: 'Delivery Policy' },
          { to: '/internship-terms', label: 'Internship Terms' },
          { to: '/disclaimer', label: 'Disclaimer' },
          { to: '/grievance', label: 'Grievance' },
          { to: '/copyright', label: 'Copyright' },
        ],
      },
    },
    announcementBar: {
      enabled: { type: Boolean, default: false },
      text: { type: String, trim: true, default: '' },
      link: { type: String, trim: true, default: '/internships' },
    },
    paymentConfig: {
      upiId: { type: String, trim: true, default: 'nexats@upi' },
      qrCodeUrl: { type: String, trim: true, default: '' },
      instructions: {
        type: String,
        trim: true,
        default: 'Scan the QR code or pay via UPI, then submit your 12-digit UTR / Transaction ID for verification.',
      },
    },
    seoDefaults: {
      title: {
        type: String,
        trim: true,
        default: `${BRAND_NAME} | Virtual Internships, Notes & IT Services`,
      },
      description: {
        type: String,
        trim: true,
        default:
          'Virtual internships, digital study notes, project kits, and verifiable certificates.',
      },
    },
    integrations: {
      smtpEnabled: { type: Boolean, default: true },
      razorpayEnabled: { type: Boolean, default: true },
      manualUpiEnabled: { type: Boolean, default: true },
    },
    modules: {
      internships: { type: Boolean, default: true },
      notes: { type: Boolean, default: true },
      certificates: { type: Boolean, default: true },
      careers: { type: Boolean, default: true },
      supportTickets: { type: Boolean, default: true },
    },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      trim: true,
      default: 'We are performing scheduled maintenance. Please check back shortly.',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true },
);

const Settings = mongoose.model('Settings', settingsSchema);

export default Settings;
