import { useSite } from '../context/useSite'
import { DEFAULT_TESTIMONIALS } from '../data/homeData'

function TestimonialsPage() {
  const { home } = useSite()
  const testimonials = home?.testimonials?.length ? home.testimonials : DEFAULT_TESTIMONIALS

  return (
    <section className="space-y-8">
      <div className="space-y-2 text-center">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Reviews
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Student &amp; Client Testimonials
        </h1>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((t, idx) => (
          <article
            key={t._id || t.id || t.name || idx}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <p className="text-amber-500">{'★'.repeat(t.rating || 5)}</p>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-700">
              &ldquo;{t.message || t.quote}&rdquo;
            </p>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-sm font-bold text-slate-900">{t.name}</p>
              <p className="text-xs text-slate-500">
                {[t.role, t.companyOrCollege].filter(Boolean).join(' • ')}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default TestimonialsPage
