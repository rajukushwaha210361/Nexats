import { Link } from 'react-router-dom'
import { BRAND_NAME, BRAND_SHORT_NAME, BRAND_TRUST_LINE, INFO_EMAIL, SUPPORT_EMAIL } from '../constants/brand'
import { useSite } from '../context/useSite'

const PLATFORM_LINKS = [
  { to: '/internships', label: 'Internships' },
  { to: '/notes', label: 'Notes & Kits' },
  { to: '/services', label: 'IT Services' },
  { to: '/verify', label: 'Verify Certificate' },
]

const COMPANY_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/careers', label: 'Careers' },
  { to: '/testimonials', label: 'Testimonials' },
  { to: '/faq', label: 'FAQ' },
]

const LEGAL_LINKS = [
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refund-policy', label: 'Refund Policy' },
  { to: '/cancellation-policy', label: 'Cancellation Policy' },
  { to: '/delivery-policy', label: 'Delivery Policy' },
  { to: '/internship-terms', label: 'Internship Terms' },
  { to: '/disclaimer', label: 'Disclaimer' },
  { to: '/grievance', label: 'Grievance' },
  { to: '/copyright', label: 'Copyright' },
]

function Footer() {
  const { settings } = useSite()
  const year = new Date().getFullYear()
  const shortName = settings?.shortName || BRAND_SHORT_NAME
  const companyName = settings?.companyName || BRAND_NAME
  const footerDesc =
    settings?.footer?.description ||
    settings?.description ||
    `${companyName} — Virtual internships, study notes, IT services, and instant QR-verifiable certificates.`
  const platformLinks = settings?.footer?.platformLinks?.length
    ? settings.footer.platformLinks
    : PLATFORM_LINKS
  const companyLinks = settings?.footer?.companyLinks?.length
    ? settings.footer.companyLinks
    : COMPANY_LINKS
  const legalLinks = settings?.footer?.legalLinks?.length
    ? settings.footer.legalLinks
    : LEGAL_LINKS
  const supportEmail = settings?.contact?.supportEmail || settings?.contact?.email || SUPPORT_EMAIL
  const infoEmail = settings?.contact?.infoEmail || INFO_EMAIL
  const copyrightText =
    settings?.footer?.copyrightText || `© ${year} ${BRAND_TRUST_LINE}. All rights reserved.`

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-slate-900">
              {settings?.logoUrl ? (
                <img src={settings.logoUrl} alt={shortName} className="h-8 w-8 rounded-lg object-cover" />
              ) : (
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white"
                  aria-hidden="true"
                >
                  {shortName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="text-base tracking-tight">{shortName}</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{footerDesc}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {platformLinks.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="transition-colors hover:text-indigo-600">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Company
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {companyLinks.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="transition-colors hover:text-indigo-600">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Legal &amp; Compliance
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-1.5 text-sm text-slate-600">
              {legalLinks.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="transition-colors hover:text-indigo-600">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>{copyrightText}</p>
          <div className="flex flex-wrap gap-4">
            <a href={`mailto:${supportEmail}`} className="hover:text-indigo-600">
              {supportEmail}
            </a>
            <a href={`mailto:${infoEmail}`} className="hover:text-indigo-600">
              {infoEmail}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
