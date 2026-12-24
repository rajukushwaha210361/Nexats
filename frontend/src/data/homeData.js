import { BRAND_NAME, BRAND_SHORT_NAME, CERTIFICATE_PREFIX } from '../constants/brand'

/**
 * Structured landing-page data arrays for the Home Page.
 * Designed to match API payload shapes so live backend endpoints can
 * override or replace any section cleanly without UI changes.
 */

export const TRUST_STATS = [
  {
    id: 'students',
    value: '1,500+',
    label: 'Students Trained',
    sublabel: 'Across colleges & cohorts',
  },
  {
    id: 'domains',
    value: '12+',
    label: 'Active Domains',
    sublabel: 'Web, Data, Cloud, UI/UX & more',
  },
  {
    id: 'certificates',
    value: '1,200+',
    label: 'Verified Certificates',
    sublabel: `Instant ${CERTIFICATE_PREFIX} QR registry`,
  },
  {
    id: 'projects',
    value: '45+',
    label: 'IT Projects Delivered',
    sublabel: 'Academic & business builds',
  },
]

export const FEATURED_INTERNSHIPS = [
  {
    id: 'fs-web',
    title: 'Full-Stack Web Development',
    domain: 'Web Development',
    duration: '4 / 8 Weeks',
    mode: 'Virtual • Self-Paced + Mentor Review',
    fee: 299,
    badge: 'Most Popular',
    description:
      'Build responsive React, Node.js, Express, and MongoDB applications with REST APIs, auth flows, and live deployment.',
    skills: ['React', 'Node.js', 'MongoDB'],
    to: '/internships',
  },
  {
    id: 'data-python',
    title: 'Python & Data Analytics',
    domain: 'Data Science',
    duration: '4 Weeks',
    mode: 'Virtual • Weekly Tasks',
    fee: 249,
    badge: 'Trending',
    description:
      'Clean datasets, perform exploratory analysis, create visual dashboards, and ship reproducible Jupyter notebooks.',
    skills: ['Python', 'Pandas', 'SQL'],
    to: '/internships',
  },
  {
    id: 'uiux-design',
    title: 'UI/UX Product Design',
    domain: 'Product Design',
    duration: '4 Weeks',
    mode: 'Virtual • Portfolio Track',
    fee: 199,
    badge: 'Beginner Friendly',
    description:
      'Master wireframing, component libraries, accessibility contrast, and interactive Figma prototypes for real briefs.',
    skills: ['Figma', 'Wireframes', 'Design Systems'],
    to: '/internships',
  },
  {
    id: 'cloud-devops',
    title: 'Cloud & Backend Foundations',
    domain: 'Cloud & DevOps',
    duration: '6 Weeks',
    mode: 'Virtual • Hands-On Labs',
    fee: 349,
    badge: 'New Cohort',
    description:
      'Learn Linux basics, Docker containers, CI/CD workflows, environment security, and production API monitoring.',
    skills: ['Docker', 'CI/CD', 'REST Security'],
    to: '/internships',
  },
]

export const POPULAR_NOTES = [
  {
    id: 'note-dsa',
    title: 'DSA & Placement Prep Master Notes',
    subject: 'Data Structures',
    category: 'PDF Notes',
    previewBadge: 'Sample Preview',
    price: 149,
    originalPrice: 299,
    meta: '120+ Pages • PDF',
    description:
      'Crisp visual notes covering Arrays, Trees, Graphs, Dynamic Programming, and top interview patterns.',
    to: '/notes',
  },
  {
    id: 'kit-mern',
    title: 'MERN Stack Starter Project Kit',
    subject: 'Full-Stack Web',
    category: 'Project Kit',
    previewBadge: 'Sample Preview',
    price: 299,
    originalPrice: 599,
    meta: 'Source + Docs • ZIP',
    description:
      'Production-ready authentication boilerplate, admin dashboard layout, API docs, and deployment checklist.',
    to: '/notes',
  },
  {
    id: 'note-dbms',
    title: 'DBMS, SQL & OS Revision Pack',
    subject: 'Core CS',
    category: 'PDF Notes',
    previewBadge: 'Sample Preview',
    price: 99,
    originalPrice: 199,
    meta: '85 Pages • PDF',
    description:
      'Exam-ready summaries with ER diagrams, normalization walkthroughs, SQL query sheets, and OS scheduling notes.',
    to: '/notes',
  },
  {
    id: 'kit-python',
    title: 'Python Analytics Mini-Project Bundle',
    subject: 'Data Analytics',
    category: 'Project Kit',
    previewBadge: 'Sample Preview',
    price: 249,
    originalPrice: 499,
    meta: '5 Notebooks + Datasets',
    description:
      'End-to-end EDA notebooks, clean CSV datasets, chart templates, and presentation-ready report outlines.',
    to: '/notes',
  },
]

export const IT_SERVICES = [
  {
    id: 'web-dev',
    title: 'Web Development',
    tagline: 'Fast, responsive & SEO-ready sites',
    description:
      'Modern marketing websites, student portals, e-commerce stores, and admin dashboards built with React, Tailwind CSS, and Node.js.',
    deliverables: ['Responsive UI & UX', 'API & Payment Integration', 'Deployment & SSL Setup'],
    timeline: '1–4 Weeks',
    icon: 'globe',
    to: '/services',
  },
  {
    id: 'custom-apps',
    title: 'Custom Apps & Platforms',
    tagline: 'Tailored internal tools & SaaS MVPs',
    description:
      'End-to-end web apps with role-based dashboards, automated invoicing, certificate registries, and scalable MongoDB backends.',
    deliverables: ['Role-Based Auth', 'Automated PDF / Emails', 'Cloud Hosting & Docs'],
    timeline: '3–8 Weeks',
    icon: 'layers',
    to: '/services',
  },
  {
    id: 'academic-business',
    title: 'Academic & Business Solutions',
    tagline: 'From capstones to SME automation',
    description:
      'Guided architecture support for final-year academic builds, portfolio websites, CRM pipelines, and workflow automation for growing teams.',
    deliverables: ['Requirement Consultation', 'Clean Code Handover', 'Maintenance Support'],
    timeline: 'Flexible',
    icon: 'briefcase',
    to: '/contact',
  },
]

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Enroll',
    description: 'Pick your internship domain, verify your exact certificate name, and complete registration in minutes.',
  },
  {
    step: '02',
    title: 'Complete Tasks',
    description: 'Follow structured weekly milestones, use practical project kits, and push your code to GitHub or a live URL.',
  },
  {
    step: '03',
    title: 'Get Evaluated',
    description: 'Submit work through your dashboard for mentor review, actionable feedback, and marks approval.',
  },
  {
    step: '04',
    title: 'Receive QR-Verified Certificate',
    description: `Unlock your official ${CERTIFICATE_PREFIX} Certificate ID with a scannable QR code verifiable anytime online.`,
  },
]

export const WHY_CHOOSE_FEATURES = [
  {
    id: 'qr-certs',
    title: 'QR-Verified Certificates',
    description: `Every credential issued by ${BRAND_NAME} carries a unique ${CERTIFICATE_PREFIX} ID and QR code recruiters can validate publicly in seconds.`,
    icon: 'shield',
  },
  {
    id: 'project-kits',
    title: 'Practical Project Kits',
    description: 'Learn by shipping real code with clean starter templates, curated notes, and deployment checklists — not passive slides.',
    icon: 'package',
  },
  {
    id: 'mentor-review',
    title: 'Mentor Review',
    description: 'Weekly assignment submissions are reviewed with constructive feedback, marks, and clear revision guidance when needed.',
    icon: 'check',
  },
  {
    id: 'affordable-pricing',
    title: 'Affordable Pricing',
    description: 'Student-friendly INR pricing with transparent fees, zero hidden subscriptions, and instant UPI or gateway checkout.',
    icon: 'wallet',
  },
]

export const DEFAULT_TESTIMONIALS = [
  {
    id: 't1',
    name: 'Ananya Deshmukh',
    role: 'B.Tech CSE • Final Year',
    rating: 5,
    quote: `The Full-Stack internship pushed me to deploy my first real MERN project. Having a public ${BRAND_SHORT_NAME} QR link on my resume immediately stood out in interviews.`,
  },
  {
    id: 't2',
    name: 'Rohan Kulkarni',
    role: 'BCA Graduate',
    rating: 5,
    quote: 'The DSA & DBMS revision PDFs saved me weeks before placements. Concise diagrams, zero fluff, and instant download after checkout.',
  },
  {
    id: 't3',
    name: 'Sneha Nair',
    role: 'UI/UX Intern Alumni',
    rating: 5,
    quote: 'Mentor feedback on my weekly Figma submissions was genuinely helpful. I went from rough wireframes to a portfolio case study I am proud of.',
  },
  {
    id: 't4',
    name: 'Karthik Reddy',
    role: 'Startup Founder',
    rating: 5,
    quote: `${BRAND_NAME} delivered our client portal and quotation workflow on time with clean code and responsive support throughout.`,
  },
  {
    id: 't5',
    name: 'Priya Sharma',
    role: 'MCA Student',
    rating: 5,
    quote: 'Very transparent pricing and smooth UPI verification. My offer letter was ready in the dashboard immediately after enrolling.',
  },
  {
    id: 't6',
    name: 'Aditya Verma',
    role: 'Data Analytics Track',
    rating: 4,
    quote: 'Loved the structured weekly deadlines. Building real dashboards in Python gave me concrete proof of work for my LinkedIn profile.',
  },
]

export const DEFAULT_FAQS = [
  {
    id: 'faq-1',
    question: `How do ${BRAND_SHORT_NAME} virtual internships work?`,
    answer:
      'Choose a track, register with your exact certificate name, and unlock your Offer Letter inside the dashboard. Each week you submit practical tasks via GitHub or live links for mentor evaluation and feedback.',
  },
  {
    id: 'faq-2',
    question: 'Are certificates genuinely verifiable by colleges and recruiters?',
    answer: `Yes. Once your required tasks are approved, we issue a unique ${CERTIFICATE_PREFIX} Certificate ID paired with a QR code pointing directly to our public verification portal (/verify/:certId). Personal email and phone details are never exposed publicly.`,
  },
  {
    id: 'faq-3',
    question: 'How do I access PDF notes and project kits after payment?',
    answer:
      'Gateway payments unlock protected, signed download links immediately inside Dashboard → Orders & Invoices. Manual UPI submissions with a 12-digit UTR number are typically verified within 24 business hours.',
  },
  {
    id: 'faq-4',
    question: 'Can businesses or students request custom IT projects?',
    answer:
      'Yes! Visit the IT Services page or Contact Us to share your requirements. We deliver custom websites, full-stack portals, academic build guidance, and ongoing maintenance with clear milestone quotations.',
  },
]
