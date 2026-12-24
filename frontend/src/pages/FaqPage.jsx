import { useState } from 'react'
import { SUPPORT_EMAIL } from '../constants/brand'
import { useSite } from '../context/useSite'
import { DEFAULT_FAQS } from '../data/homeData'

function FaqPage() {
  const { home, settings } = useSite()
  const faqs = home?.faqs?.length ? home.faqs : DEFAULT_FAQS
  const supportEmail = settings?.contact?.supportEmail || settings?.contact?.email || SUPPORT_EMAIL
  const [openId, setOpenId] = useState(faqs[0]?._id || faqs[0]?.id || 'faq-0')

  return (
    <section className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-2 text-center">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Help Center
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-slate-600">
          Need more help? Reach out to{' '}
          <a href={`mailto:${supportEmail}`} className="font-semibold text-indigo-600 hover:underline">
            {supportEmail}
          </a>
          .
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map((faq, idx) => {
          const faqKey = faq._id || faq.id || `faq-${idx}`
          const isOpen = openId === faqKey
          return (
            <div key={faqKey} className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? '' : faq.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900"
              >
                <span>{faq.question}</span>
                <span className="text-slate-400">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                  {faq.answer}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default FaqPage
