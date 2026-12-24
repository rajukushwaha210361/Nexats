import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { assertEnv, env } from '../config/env.js';
import {
  BRAND_NAME,
  BRAND_SHORT_NAME,
  DOMAIN_URL,
  INFO_EMAIL,
  SUPPORT_EMAIL,
} from '../constants/brand.js';
import HomeContent from '../models/HomeContent.js';
import PageContent from '../models/PageContent.js';
import Settings from '../models/Settings.js';
import { DEFAULT_HOME_CONTENT } from './seedHomeContent.js';

export const DEFAULT_SITE_SETTINGS = {
  key: 'global',
  companyName: BRAND_NAME,
  shortName: BRAND_SHORT_NAME,
  tagline: 'Virtual Internships, Digital Notes & IT Services',
  description: `${BRAND_NAME} — Virtual internships, study notes, IT services, and instant QR-verifiable certificates.`,
  logoUrl: '',
  faviconUrl: '',
  contact: {
    email: SUPPORT_EMAIL,
    supportEmail: SUPPORT_EMAIL,
    infoEmail: INFO_EMAIL,
    phone: '',
    whatsapp: '910000000000',
    address: 'India',
    officeHours: 'Mon–Sat, 10:00 AM – 6:30 PM IST',
  },
  socialLinks: {
    website: DOMAIN_URL,
    linkedin: '',
    github: '',
    instagram: '',
    youtube: '',
    twitter: '',
  },
  footer: {
    description: `${BRAND_NAME} — Virtual internships, study notes, IT services, and instant QR-verifiable certificates.`,
    copyrightText: `© ${new Date().getFullYear()} ${BRAND_NAME}. All rights reserved.`,
    platformLinks: [
      { to: '/internships', label: 'Internships' },
      { to: '/notes', label: 'Notes & Kits' },
      { to: '/services', label: 'IT Services' },
      { to: '/verify', label: 'Verify Certificate' },
    ],
    companyLinks: [
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact' },
      { to: '/careers', label: 'Careers' },
      { to: '/testimonials', label: 'Testimonials' },
      { to: '/faq', label: 'FAQ' },
    ],
    legalLinks: [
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
  announcementBar: {
    enabled: false,
    text: '',
    link: '/internships',
  },
  paymentConfig: {
    upiId: 'nexats@upi',
    qrCodeUrl: '',
    instructions:
      'Scan the QR code or pay via UPI, then submit your 12-digit UTR / Transaction ID for verification.',
  },
};

export const DEFAULT_PAGES = [
  {
    slug: 'about',
    badge: `About ${BRAND_SHORT_NAME}`,
    title: 'Practical Learning, Internships & Verifiable Credentials',
    subtitle: `${BRAND_NAME} is an education and skill-development platform built for students and early-career learners. We offer structured virtual internships, concise PDF study notes, and hands-on project kits.`,
    sections: [
      {
        heading: 'Virtual Internships',
        body: 'Structured, project-based remote internship tracks designed around practical industry skills. Learners build real projects, share LinkedIn/GitHub proof, and earn verifiable completion certificates.',
      },
      {
        heading: 'Study Notes & Project Kits',
        body: 'Concise, well-organized PDF notes, revision guides, starter templates, and architecture kits crafted to help students grasp core CS and software engineering concepts quickly.',
      },
      {
        heading: 'Transparent Pricing & Public Verification',
        body: `Every fee is displayed upfront in INR (₹). Each issued certificate includes a unique ID and QR code so recruiters and colleges can verify authenticity on ${DOMAIN_URL}/verify without exposing personal contact details.`,
      },
    ],
    isActive: true,
  },
  {
    slug: 'privacy',
    badge: 'Legal & Privacy',
    title: 'Privacy Policy',
    subtitle: `How ${BRAND_NAME} collects, uses, and protects your personal information.`,
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'We collect your name, email address, phone number, and academic/portfolio links when you register, enroll in an internship, purchase notes, or apply for a career role.',
      },
      {
        heading: '2. How We Use Information',
        body: 'Your information is used strictly to deliver programs, verify payments, issue Offer Letters and QR-verifiable certificates, and send transactional notifications.',
      },
      {
        heading: '3. Public Certificate Privacy',
        body: `Public certificate verification (${DOMAIN_URL}/verify) displays only your certificate name, program title, domain, issue date, and status — never your email address or mobile number.`,
      },
    ],
    isActive: true,
  },
  {
    slug: 'terms',
    badge: 'Legal & Terms',
    title: 'Terms & Conditions',
    subtitle: `Terms governing your use of ${BRAND_NAME} (${DOMAIN_URL}) programs, notes, and services.`,
    sections: [
      {
        heading: '1. Account & Eligibility',
        body: 'You must provide accurate registration details, including your exact full name as it should appear on certificates. Accounts may not be shared or transferred.',
      },
      {
        heading: '2. Internship Completion & Certificates',
        body: 'Certificates are unlocked only after payment verification and manual approval of all required weekly LinkedIn proof submissions.',
      },
      {
        heading: '3. Intellectual Property',
        body: `All study notes, project kits, and portal materials remain the intellectual property of ${BRAND_NAME} and are licensed for personal learning use only.`,
      },
    ],
    isActive: true,
  },
  {
    slug: 'refund-policy',
    badge: 'No Refund Policy',
    title: 'No Refund Policy',
    subtitle: `All payments made on ${BRAND_NAME} for internships and notes are final and non-refundable.`,
    sections: [
      {
        heading: '1. Final & Non-Refundable Payments',
        body: `All payments made on ${BRAND_NAME} for virtual internships, PDF study notes, and project kits are final and non-refundable once submitted.`,
      },
      {
        heading: '2. Verification Before Purchase',
        body: 'Students are advised to review program details, duration, syllabus, and pricing carefully before completing payment.',
      },
      {
        heading: '3. Support Assistance',
        body: `For payment verification status or technical access issues, contact ${SUPPORT_EMAIL} with your 12-digit UTR / transaction reference.`,
      },
    ],
    isActive: true,
  },
];

export const seedAllSiteData = async () => {
  const existingSettings = await Settings.findOne({ key: 'global' });
  const settings = existingSettings || (await Settings.create(DEFAULT_SITE_SETTINGS));

  const existingHome = await HomeContent.findOne({ key: 'home' });
  const home = existingHome || (await HomeContent.create(DEFAULT_HOME_CONTENT));

  const pages = [];
  for (const pageDef of DEFAULT_PAGES) {
    let page = await PageContent.findOne({ slug: pageDef.slug });
    if (!page) {
      page = await PageContent.create(pageDef);
    }
    pages.push(page);
  }

  return { settings, home, pages };
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  assertEnv(['MONGODB_URI']);
  mongoose
    .connect(env.mongoUri)
    .then(async () => {
      await seedAllSiteData();
      console.log('SiteSettings, HomeContent, and PageContent seeded successfully.');
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed site data:', err.message);
      process.exit(1);
    });
}
