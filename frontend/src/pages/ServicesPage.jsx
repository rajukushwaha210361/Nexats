import { Link } from 'react-router-dom'
import { BRAND_NAME } from '../constants/brand'
import { useSite } from '../context/useSite'
import { IT_SERVICES } from '../data/homeData'

function ServicesPage() {
  const { home, settings } = useSite()
  const services = home?.itServices?.length ? home.itServices : IT_SERVICES
  const companyName = settings?.companyName || BRAND_NAME

  return (
    <section className="space-y-10">
      <div className="space-y-3">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          IT Services
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Custom Web, App &amp; Business Solutions
        </h1>
        <p className="max-w-2xl text-slate-600">
          {companyName} builds production-ready web platforms, mobile apps, and academic/business
          software tailored to your goals.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {services.map((svc, idx) => (
          <article
            key={svc._id || svc.id || svc.title || idx}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div>
              <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {svc.tagline || svc.tag || 'Service'}
              </span>
              <h2 className="mt-3 text-lg font-bold text-slate-900">{svc.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{svc.description}</p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <Link
                to="/contact"
                className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Request Consultation
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default ServicesPage
