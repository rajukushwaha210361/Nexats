import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { env, assertEnv } from '../config/env.js';
import { BRAND_NAME, BRAND_SHORT_NAME, CERTIFICATE_PREFIX } from '../constants/brand.js';
import HomeContent from '../models/HomeContent.js';

export const DEFAULT_HOME_CONTENT = {
  key: 'home',
  hero: {
    badge: BRAND_NAME,
    headline: 'Build Real-World Skills. Ship Projects. Get Verified.',
    subheadline:
      'Your all-in-one launchpad for Virtual Internships, concise Digital Notes & Project Kits, and custom IT Services — backed by instant QR-verifiable certificates.',
    primaryCta: { label: 'Explore Internships', link: '/internships' },
    secondaryCta: { label: 'Verify Certificate', link: '/verify' },
  },
  trustStats: [
    { value: '1,500+', label: 'Students Trained', sublabel: 'Across colleges & cohorts', icon: 'users' },
    { value: '12+', label: 'Active Domains', sublabel: 'Web, Data, Cloud, UI/UX & more', icon: 'layers' },
    {
      value: '1,200+',
      label: 'Verified Certificates',
      sublabel: `Instant ${CERTIFICATE_PREFIX} QR registry`,
      icon: 'shield',
    },
    { value: '45+', label: 'IT Projects Delivered', sublabel: 'Academic & business builds', icon: 'briefcase' },
  ],
  itServices: [
    {
      title: 'Web Development',
      tagline: 'Fast, responsive & SEO-ready sites',
      description:
        'Modern marketing websites, student portals, e-commerce stores, and admin dashboards built with React, Tailwind CSS, and Node.js.',
      deliverables: ['Responsive UI & UX', 'API & Payment Integration', 'Deployment & SSL Setup'],
      timeline: '1–4 Weeks',
      icon: 'globe',
      link: '/services',
      order: 1,
      isActive: true,
    },
    {
      title: 'Custom Apps & Platforms',
      tagline: 'Tailored internal tools & SaaS MVPs',
      description:
        'End-to-end web apps with role-based dashboards, automated invoicing, certificate registries, and scalable MongoDB backends.',
      deliverables: ['Role-Based Auth', 'Automated PDF / Emails', 'Cloud Hosting & Docs'],
      timeline: '3–8 Weeks',
      icon: 'layers',
      link: '/services',
      order: 2,
      isActive: true,
    },
    {
      title: 'Academic & Business Solutions',
      tagline: 'From capstones to SME automation',
      description:
        'Guided architecture support for final-year academic builds, portfolio websites, CRM pipelines, and workflow automation for growing teams.',
      deliverables: ['Requirement Consultation', 'Clean Code Handover', 'Maintenance Support'],
      timeline: 'Flexible',
      icon: 'briefcase',
      link: '/contact',
      order: 3,
      isActive: true,
    },
  ],
  howItWorks: [
    {
      stepNumber: '01',
      title: 'Enroll',
      description:
        'Pick your internship domain, verify your exact certificate name, and complete registration in minutes.',
      icon: 'clipboard',
    },
    {
      stepNumber: '02',
      title: 'Complete Tasks',
      description:
        'Follow structured weekly milestones, use practical project kits, and push your code to GitHub or a live URL.',
      icon: 'code',
    },
    {
      stepNumber: '03',
      title: 'Get Evaluated',
      description:
        'Submit work through your dashboard for mentor review, actionable feedback, and marks approval.',
      icon: 'check',
    },
    {
      stepNumber: '04',
      title: 'Receive QR-Verified Certificate',
      description: `Unlock your official ${CERTIFICATE_PREFIX} Certificate ID with a scannable QR code verifiable anytime online.`,
      icon: 'award',
    },
  ],
  whyChooseNexa: [
    {
      title: 'QR-Verified Certificates',
      description: `Every credential issued by ${BRAND_NAME} carries a unique ${CERTIFICATE_PREFIX} ID and QR code recruiters can validate publicly in seconds.`,
      icon: 'shield',
    },
    {
      title: 'Practical Project Kits',
      description:
        'Learn by shipping real code with clean starter templates, curated notes, and deployment checklists — not passive slides.',
      icon: 'package',
    },
    {
      title: 'Mentor Review',
      description:
        'Weekly assignment submissions are reviewed with constructive feedback, marks, and clear revision guidance when needed.',
      icon: 'check',
    },
    {
      title: 'Affordable Pricing',
      description:
        'Student-friendly INR pricing with transparent fees, zero hidden subscriptions, and instant UPI or gateway checkout.',
      icon: 'wallet',
    },
  ],
  testimonials: [
    {
      name: 'Ananya Deshmukh',
      role: 'B.Tech CSE • Final Year',
      companyOrCollege: 'Pune Institute of Computer Technology',
      message: `The Full-Stack internship pushed me to deploy my first real MERN project. Having a public ${BRAND_SHORT_NAME} QR link on my resume immediately stood out in interviews.`,
      rating: 5,
      avatar: '',
      isActive: true,
    },
    {
      name: 'Rohan Kulkarni',
      role: 'BCA Graduate',
      companyOrCollege: 'Savitribai Phule University',
      message:
        'The DSA & DBMS revision PDFs saved me weeks before placements. Concise diagrams, zero fluff, and instant download after checkout.',
      rating: 5,
      avatar: '',
      isActive: true,
    },
    {
      name: 'Sneha Nair',
      role: 'UI/UX Intern Alumni',
      companyOrCollege: 'Design Cohort',
      message:
        'Mentor feedback on my weekly Figma submissions was genuinely helpful. I went from rough wireframes to a portfolio case study I am proud of.',
      rating: 5,
      avatar: '',
      isActive: true,
    },
    {
      name: 'Karthik Reddy',
      role: 'Startup Founder',
      companyOrCollege: 'Hyderabad Tech',
      message: `${BRAND_NAME} delivered our client portal and quotation workflow on time with clean code and responsive support throughout.`,
      rating: 5,
      avatar: '',
      isActive: true,
    },
    {
      name: 'Priya Sharma',
      role: 'MCA Student',
      companyOrCollege: 'Delhi University',
      message:
        'Very transparent pricing and smooth UPI verification. My offer letter was ready in the dashboard immediately after enrolling.',
      rating: 5,
      avatar: '',
      isActive: true,
    },
    {
      name: 'Aditya Verma',
      role: 'Data Analytics Track',
      companyOrCollege: 'NIT Bhopal',
      message:
        'Loved the structured weekly deadlines. Building real dashboards in Python gave me concrete proof of work for my LinkedIn profile.',
      rating: 4,
      avatar: '',
      isActive: true,
    },
  ],
  faqs: [
    {
      question: `How do ${BRAND_SHORT_NAME} virtual internships work?`,
      answer:
        'Choose a track, register with your exact certificate name, and unlock your Offer Letter inside the dashboard. Each week you submit practical tasks via GitHub or live links for mentor evaluation and feedback.',
      order: 1,
      isActive: true,
    },
    {
      question: 'Are certificates genuinely verifiable by colleges and recruiters?',
      answer: `Yes. Once your required tasks are approved, we issue a unique ${CERTIFICATE_PREFIX} Certificate ID paired with a QR code pointing directly to our public verification portal (/verify/:certId). Personal email and phone details are never exposed publicly.`,
      order: 2,
      isActive: true,
    },
    {
      question: 'How do I access PDF notes and project kits after payment?',
      answer:
        'Gateway payments unlock protected, signed download links immediately inside Dashboard → Orders & Invoices. Manual UPI submissions with a 12-digit UTR number are typically verified within 24 business hours.',
      order: 3,
      isActive: true,
    },
    {
      question: 'Can businesses or students request custom IT projects?',
      answer:
        'Yes! Visit the IT Services page or Contact Us to share your requirements. We deliver custom websites, full-stack portals, academic build guidance, and ongoing maintenance with clear milestone quotations.',
      order: 4,
      isActive: true,
    },
  ],
};

export const seedHomeContent = async () => {
  const existing = await HomeContent.findOne({ key: 'home' });
  if (existing) {
    return existing;
  }
  return HomeContent.create(DEFAULT_HOME_CONTENT);
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  assertEnv(['MONGODB_URI']);
  mongoose
    .connect(env.mongoUri)
    .then(async () => {
      const doc = await seedHomeContent();
      console.log(`HomeContent seeded (${doc.key}).`);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed HomeContent:', err.message);
      process.exit(1);
    });
}
