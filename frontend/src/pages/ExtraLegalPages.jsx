import { Link } from 'react-router-dom'
import { BRAND_NAME, BRAND_SHORT_NAME, SUPPORT_EMAIL } from '../constants/brand'

function LegalLayout({ badge = 'Legal Policy', title, updated = 'December 21, 2026', sections }) {
  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-3">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          {badge}
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        <p className="text-sm text-slate-500">Last updated: {updated}</p>
      </div>
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        {sections.map((s) => (
          <div key={s.title} className="space-y-2 border-b border-slate-100 pb-5 last:border-b-0 last:pb-0">
            <h2 className="text-lg font-bold text-slate-900">{s.title}</h2>
            <p className="text-sm leading-relaxed text-slate-600">{s.body}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-indigo-600">
        <Link to="/terms" className="hover:underline">Terms</Link>
        <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
        <Link to="/refund-policy" className="hover:underline">Refund Policy</Link>
        <Link to="/contact" className="hover:underline">Contact Us</Link>
      </div>
    </section>
  )
}

export function CancellationPolicyPage() {
  return (
    <LegalLayout
      title="Cancellation Policy"
      sections={[
        { title: '1. Virtual Internships', body: 'You may request cancellation before program onboarding materials or task dashboards are unlocked. Once onboarding starts, cancellations are no longer eligible for refunds.' },
        { title: '2. Digital Products (PDFs & Kits)', body: 'Orders for instant-access digital products cannot be cancelled once payment is confirmed and signed download links are enabled.' },
        { title: '3. IT Services Projects', body: 'Project cancellations are governed by the signed quotation milestones; work already completed up to the cancellation notice remains billable.' },
      ]}
    />
  )
}

export function DeliveryPolicyPage() {
  return (
    <LegalLayout
      title="Digital Delivery Policy"
      sections={[
        { title: '1. PDF Notes & Project Kits', body: 'Purchased resources are delivered digitally via protected, short-lived signed download links inside your Dashboard (/dashboard → Orders & Invoices) immediately after gateway verification (or within 24 business hours for manual UPI).' },
        { title: '2. Offer Letters & Certificates', body: 'Offer Letters are available immediately upon internship enrollment inside /dashboard → Documents. Completion certificates are issued after required tasks are approved.' },
        { title: '3. Failed Delivery', body: `If you do not see your purchased items within 24 business hours, email ${SUPPORT_EMAIL} with your Order Number or UTR reference.` },
      ]}
    />
  )
}

export function InternshipTermsPage() {
  return (
    <LegalLayout
      title="Internship Terms & Code of Conduct"
      sections={[
        { title: '1. Educational Nature', body: `${BRAND_NAME} virtual internships are skill-development training programs centered on weekly practical tasks and mentor reviews. They do not guarantee employment or stipends unless explicitly stated.` },
        { title: '2. Original Work', body: 'Students must submit original code and project links. Plagiarized submissions may be rejected and can result in certificate denial or revocation.' },
        { title: '3. Certificate Eligibility', body: 'Completion certificates are issued only after all required weekly tasks are approved in the Review Queue and payment is verified.' },
      ]}
    />
  )
}

export function DisclaimerPage() {
  return (
    <LegalLayout
      title="Disclaimer"
      sections={[
        { title: '1. Educational Purpose', body: 'All notes, project kits, and internship modules are provided for educational and informational purposes only.' },
        { title: '2. Third-Party Links', body: `External links (GitHub, Figma, Drive, Razorpay, WhatsApp) are governed by their respective platforms. ${BRAND_NAME} is not responsible for third-party content or outages.` },
      ]}
    />
  )
}

export function GrievancePage() {
  return (
    <LegalLayout
      badge="Compliance"
      title="Grievance Redressal Officer"
      sections={[
        { title: '1. Grievance Contact', body: `In accordance with applicable Indian IT & consumer guidelines, please direct escalations to Grievance Officer, ${BRAND_NAME} at ${SUPPORT_EMAIL} with subject line "Grievance – [Reference ID]".` },
        { title: '2. Resolution Timeline', body: 'We acknowledge complaints within 48 hours and aim to resolve grievances within 7–15 business days.' },
        { title: '3. Details to Include', body: 'Please include your registered name, email, phone number, Order/Enrollment ID, and supporting screenshots.' },
      ]}
    />
  )
}

export function CopyrightPage() {
  return (
    <LegalLayout
      title="Copyright & Intellectual Property Policy"
      sections={[
        { title: '1. Ownership', body: `All website content, PDF study notes, project kits, brand assets, and certificates are © ${BRAND_NAME}. Unauthorized reproduction, resale, or public redistribution is prohibited.` },
        { title: '2. Takedown Requests', body: `If you believe any content on ${BRAND_SHORT_NAME} infringes your copyright, send a detailed notice to ${SUPPORT_EMAIL} with proof of ownership and the affected URL.` },
      ]}
    />
  )
}
