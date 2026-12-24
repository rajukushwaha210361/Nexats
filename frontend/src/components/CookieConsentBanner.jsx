import { useState } from 'react'
import { Link } from 'react-router-dom'

const STORAGE_KEY = 'nexats_cookie_consent'

const readConsent = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return 'accepted'
  }
}

function CookieConsentBanner() {
  const [choice, setChoice] = useState(() => readConsent())

  if (choice) return null

  const save = (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // Ignore storage failures
    }
    setChoice(value)
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:flex sm:items-center sm:justify-between sm:gap-4"
    >
      <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
        We use essential browser storage to keep you signed in and remember your cart. Read our{' '}
        <Link to="/privacy" className="font-semibold text-indigo-600 hover:underline">
          Privacy Policy
        </Link>{' '}
        to learn more.
      </p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button
          type="button"
          onClick={() => save('essential_only')}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => save('accepted')}
          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Accept
        </button>
      </div>
    </div>
  )
}

export default CookieConsentBanner
