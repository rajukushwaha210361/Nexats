import { Link } from 'react-router-dom'
import { BRAND_NAME, BRAND_SHORT_NAME, INFO_EMAIL, SUPPORT_EMAIL } from '../constants/brand'
import { useSite } from '../context/useSite'

function ContactPage() {
  const { settings } = useSite()
  const companyName = settings?.companyName || BRAND_NAME
  const supportEmail = settings?.contact?.supportEmail || settings?.contact?.email || SUPPORT_EMAIL
  const infoEmail = settings?.contact?.infoEmail || INFO_EMAIL
  const whatsapp = settings?.contact?.whatsapp || settings?.contact?.phone || '+91 XXXXX XXXXX'
  const address = settings?.contact?.address || 'India'
  const officeHours = settings?.contact?.officeHours || 'Mon–Sat, 10:00 AM – 6:30 PM IST'

  const SUPPORT_CHANNELS = [
    {
      title: 'Support Email',
      value: supportEmail,
      href: `mailto:${supportEmail}`,
      note: 'Best for payment verification, technical access, and certificate name corrections.',
    },
    {
      title: 'General Info Email',
      value: infoEmail,
      href: `mailto:${infoEmail}`,
      note: 'Partnerships, IT service enquiries, college collaborations, and media.',
    },
    {
      title: 'WhatsApp Business',
      value: whatsapp,
      href: whatsapp && !whatsapp.includes('X') ? `https://wa.me/${whatsapp.replace(/\D/g, '')}` : null,
      note: `Office Hours: ${officeHours}`,
    },
  ]
  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Contact &amp; Support
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Contact Us
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-slate-600">
          Have a question about virtual internships, study notes, project kits, payment
          verification, or certificate authenticity? Reach out through any of the official {BRAND_NAME}
          support channels below.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {SUPPORT_CHANNELS.map((channel) => (
          <article
            key={channel.title}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {channel.title}
            </p>
            {channel.href ? (
              <a
                href={channel.href}
                className="mt-2 text-lg font-bold text-slate-900 hover:text-indigo-600 hover:underline"
              >
                {channel.value}
              </a>
            ) : (
              <p className="mt-2 text-lg font-bold text-slate-900">{channel.value}</p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{channel.note}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">Operating Address</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Update these placeholders with your official KYC-verified address before submitting
            your Razorpay or Cashfree merchant application:
          </p>
          <address className="mt-4 space-y-1 text-sm not-italic text-slate-800">
            <p className="font-semibold">{companyName}</p>
            <p className="whitespace-pre-line">{address}</p>
            <p className="pt-1 text-xs text-slate-500">Hours: {officeHours}</p>
          </address>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">Before You Reach Out</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            To help our team resolve your query faster, please include the following details in
            your email or WhatsApp message:
          </p>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>Your registered full name and email address</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>Enrollment Reference ID or Certificate ID (if applicable)</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>12-digit UTR / Payment Transaction ID for payment-related inquiries</span>
            </li>
          </ul>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${BRAND_SHORT_NAME} Support Inquiry`)}`}
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Email {SUPPORT_EMAIL}
          </a>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3">
          <h2 className="text-sm font-bold text-slate-900">Location Map (Embed Placeholder)</h2>
          <span className="text-xs text-slate-400">Replace src with your Google Maps embed URL</span>
        </div>
        <iframe
          title={`${BRAND_SHORT_NAME} Office Location`}
          src="https://www.openstreetmap.org/export/embed.html?bbox=77.55%2C12.90%2C77.66%2C13.02&layer=mapnik"
          className="h-64 w-full border-0"
          loading="lazy"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-4 text-sm">
        <p className="text-slate-600">
          Looking for policy details on payments, delivery, or cancellations?
        </p>
        <div className="flex flex-wrap gap-4 font-semibold text-indigo-600">
          <Link to="/refund-policy" className="hover:underline">
            Refund Policy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms &amp; Conditions
          </Link>
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </section>
  )
}

export default ContactPage
