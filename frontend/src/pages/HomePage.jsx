import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BRAND_NAME, BRAND_SHORT_NAME, CERTIFICATE_PREFIX } from '../constants/brand'
import { useAuth } from '../context/useAuth'
import { useSite } from '../context/useSite'
import {
  DEFAULT_FAQS,
  DEFAULT_TESTIMONIALS,
  FEATURED_INTERNSHIPS,
  HOW_IT_WORKS_STEPS,
  IT_SERVICES,
  POPULAR_NOTES,
  TRUST_STATS,
  WHY_CHOOSE_FEATURES,
} from '../data/homeData'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'
import { formatINR } from '../utils/formatCurrency'

function ServiceIcon({ name }) {
  if (name === 'globe') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 010 18M12 3a13 13 0 000 18" />
      </svg>
    )
  }
  if (name === 'layers') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />
      </svg>
    )
  }
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 12h18" />
    </svg>
  )
}

function FeatureIcon({ name }) {
  if (name === 'shield') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
      </svg>
    )
  }
  if (name === 'package') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.3 8.2L12 13l8.7-4.8M12 13v8" />
      </svg>
    )
  }
  if (name === 'check') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 11l3 3L22 4" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
      </svg>
    )
  }
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 10h20M7 15h3" />
    </svg>
  )
}

function QrIllustrationGrid() {
  const cells = [
    1, 1, 1, 0, 1, 1, 1,
    1, 0, 1, 1, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
    0, 1, 0, 1, 0, 1, 0,
    1, 1, 1, 1, 1, 0, 1,
    1, 0, 1, 0, 1, 1, 0,
    1, 1, 1, 0, 1, 0, 1,
  ]
  return (
    <div className="grid grid-cols-7 gap-0.5 rounded-lg bg-white p-1.5 shadow-inner" aria-hidden="true">
      {cells.map((filled, idx) => (
        <span
          key={idx}
          className={`h-2 w-2 rounded-[2px] ${filled ? 'bg-slate-900' : 'bg-slate-100'}`}
        />
      ))}
    </div>
  )
}

function StarRow({ count = 5 }) {
  const safeCount = Math.min(5, Math.max(1, Number(count) || 5))
  return (
    <div className="flex items-center gap-0.5 text-amber-400" aria-label={`${safeCount} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          className={`h-4 w-4 ${n <= safeCount ? 'fill-current' : 'fill-slate-200'}`}
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.447a1 1 0 00-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 00-.364-1.118L2.075 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.274-3.957z" />
        </svg>
      ))}
    </div>
  )
}

const getInitials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'N'

function HomePage() {
  const navigate = useNavigate()
  const { isAdmin, isEmployee } = useAuth()
  const { siteLoading, home: siteHome } = useSite()

  // Live homepage CMS content from SiteContext (falls back to homeData.js ONLY if API fails)
  const [internships, setInternships] = useState(FEATURED_INTERNSHIPS)
  const [notes, setNotes] = useState(POPULAR_NOTES)

  // UI state
  const [testimonialIndex, setTestimonialIndex] = useState(0)
  const [isCarouselPaused, setIsCarouselPaused] = useState(false)
  const [cardsPerView, setCardsPerView] = useState(() => {
    if (typeof window === 'undefined') return 3
    if (window.innerWidth >= 1024) return 3
    if (window.innerWidth >= 768) return 2
    return 1
  })
  const [openFaqId, setOpenFaqId] = useState('faq-0')
  const [certQuery, setCertQuery] = useState('')
  const [certError, setCertError] = useState('')

  // Newsletter state
  const [email, setEmail] = useState('')
  const [nlStatus, setNlStatus] = useState({ type: '', text: '' })
  const [nlSubmitting, setNlSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false

    Promise.allSettled([
      api.get(ENDPOINTS.internships.list),
      api.get(ENDPOINTS.products.list),
    ])
      .then(([internRes, prodRes]) => {
        if (cancelled) return

        if (internRes.status === 'fulfilled') {
        const list = internRes.value.data?.internships || []
        if (list.length > 0) {
          setInternships(
            list.slice(0, 4).map((item) => ({
              id: item._id,
              title: item.title,
              domain: item.domain || 'Technology',
              duration: item.duration || '4 Weeks',
              mode: 'Virtual • Mentor Review',
              fee: item.fee,
              badge: 'Active Track',
              description:
                Array.isArray(item.syllabus) && item.syllabus.length > 0
                  ? `Covers ${item.syllabus.slice(0, 3).join(', ')}.`
                  : 'Hands-on project-based virtual internship with weekly reviews and certificate.',
              skills: Array.isArray(item.syllabus) ? item.syllabus.slice(0, 3) : [],
              to: '/internships',
            })),
          )
        }
      }

      if (prodRes.status === 'fulfilled') {
        const list = prodRes.value.data?.products || []
        if (list.length > 0) {
          setNotes(
            list.slice(0, 4).map((item) => ({
              id: item._id,
              title: item.title,
              subject: item.category || 'Study Resource',
              category: item.category || 'Digital Kit',
              previewBadge: 'Sample Preview',
              price: item.price,
              originalPrice: item.price > 0 ? Math.round(item.price * 1.8) : 0,
              meta: 'Protected PDF / Kit',
              description:
                item.description || 'Instant digital access inside your dashboard after verification.',
              to: '/notes',
            })),
          )
        }
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  const homeLoading = siteLoading && !siteHome
  const homeContent = siteHome

  const hero = homeContent?.hero || {
    badge: BRAND_NAME,
    headline: 'Build Real-World Skills. Ship Projects. Get Verified.',
    subheadline:
      'Your all-in-one launchpad for Virtual Internships, concise Digital Notes & Project Kits, and custom IT Services — backed by instant QR-verifiable certificates.',
    primaryCta: { label: 'Explore Internships', link: '/internships' },
    secondaryCta: { label: 'Verify Certificate', link: '/verify' },
  }
  const trustStats = homeContent?.trustStats?.length ? homeContent.trustStats : TRUST_STATS
  const itServices = homeContent?.itServices?.length ? homeContent.itServices : IT_SERVICES
  const howItWorks = homeContent?.howItWorks?.length ? homeContent.howItWorks : HOW_IT_WORKS_STEPS
  const whyChooseNexa = homeContent?.whyChooseNexa?.length
    ? homeContent.whyChooseNexa
    : WHY_CHOOSE_FEATURES
  const testimonials = homeContent?.testimonials?.length
    ? homeContent.testimonials
    : DEFAULT_TESTIMONIALS
  const faqs = homeContent?.faqs?.length ? homeContent.faqs : DEFAULT_FAQS

  useEffect(() => {
    const updateCardsPerView = () => {
      if (window.innerWidth >= 1024) setCardsPerView(3)
      else if (window.innerWidth >= 768) setCardsPerView(2)
      else setCardsPerView(1)
    }
    window.addEventListener('resize', updateCardsPerView)
    return () => window.removeEventListener('resize', updateCardsPerView)
  }, [])

  const maxTestimonialIndex = Math.max(0, testimonials.length - cardsPerView)

  useEffect(() => {
    setTestimonialIndex((prev) => Math.min(prev, maxTestimonialIndex))
  }, [maxTestimonialIndex])

  useEffect(() => {
    if (isCarouselPaused || maxTestimonialIndex <= 0) return undefined
    const timer = window.setInterval(() => {
      setTestimonialIndex((prev) => (prev >= maxTestimonialIndex ? 0 : prev + 1))
    }, 3800)
    return () => window.clearInterval(timer)
  }, [isCarouselPaused, maxTestimonialIndex])

  const handlePrevTestimonial = () => {
    setTestimonialIndex((prev) => (prev <= 0 ? maxTestimonialIndex : prev - 1))
  }

  const handleNextTestimonial = () => {
    setTestimonialIndex((prev) => (prev >= maxTestimonialIndex ? 0 : prev + 1))
  }

  const handleQuickVerify = (e) => {
    e.preventDefault()
    const cleaned = certQuery.trim().toUpperCase()
    if (!cleaned) {
      setCertError(`Please enter a Certificate ID (e.g., ${CERTIFICATE_PREFIX}2026-0001).`)
      return
    }
    setCertError('')
    navigate(`/verify/${encodeURIComponent(cleaned)}`)
  }

  const handleSubscribe = (e) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) return
    setNlSubmitting(true)
    setNlStatus({
      type: 'success',
      text: `Subscribed to ${BRAND_SHORT_NAME} updates! Check your inbox for new cohorts.`,
    })
    setEmail('')
    setNlSubmitting(false)
  }

  if (homeLoading) {
    return (
      <div className="space-y-12" aria-busy="true" aria-label="Loading homepage">
        <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="h-6 w-40 rounded-full bg-slate-200" />
          <div className="mt-6 h-12 w-3/4 rounded-xl bg-slate-200" />
          <div className="mt-4 h-5 w-2/3 rounded bg-slate-100" />
          <div className="mt-8 flex gap-3">
            <div className="h-11 w-40 rounded-xl bg-indigo-200" />
            <div className="h-11 w-40 rounded-xl bg-slate-200" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-16 lg:space-y-24">
      {/* ================================================================
          SCROLL 1: HERO & TRUST BAR
         ================================================================ */}
      <section className="space-y-8">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-6 py-10 shadow-sm sm:px-10 sm:py-14 lg:px-12 lg:py-16">
          {/* Decorative ambient gradients */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-100/70 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-100/60 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Copy */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
                <span className="h-2 w-2 rounded-full bg-indigo-600" aria-hidden="true" />
                <span>{hero.badge || BRAND_NAME}</span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.12]">
                {hero.headline}
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {hero.subheadline}
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to={hero.primaryCta?.link || '/internships'}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md"
                >
                  <span>{hero.primaryCta?.label || 'Explore Internships'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  to={hero.secondaryCta?.link || '/verify'}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
                >
                  <svg className="h-4 w-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span>{hero.secondaryCta?.label || 'Verify Certificate'}</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-emerald-600">✓</span> Transparent INR Pricing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-emerald-600">✓</span> Mentor-Reviewed Submissions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-emerald-600">✓</span> Public QR Registry
                </span>
              </div>
            </div>

            {/* Clean Visual Illustration Panel (Zero External Images) */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md">
                {/* Floating top badge */}
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Live Credential Verification Enabled
                </div>

                {/* Mock Certificate & Progress Card */}
                <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-xl">
                  <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-300">
                        {BRAND_SHORT_NAME} Verified Credential
                      </p>
                      <h2 className="mt-1 text-lg font-bold tracking-tight">
                        Full-Stack Web Intern
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-slate-300">
                        ID: {CERTIFICATE_PREFIX}2026-0042
                      </p>
                    </div>
                    <QrIllustrationGrid />
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">Weekly Project Milestones</span>
                      <span className="font-semibold text-emerald-300">4 / 4 Approved</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-indigo-400 to-emerald-400" />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                        <p className="text-[11px] text-slate-300">Offer Letter</p>
                        <p className="mt-0.5 text-sm font-semibold text-white">Ready PDF</p>
                      </div>
                      <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                        <p className="text-[11px] text-slate-300">Registry Status</p>
                        <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Authentic
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact secondary highlight row */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Link
                    to="/internships"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    Internships
                  </Link>
                  <Link
                    to="/notes"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    Notes &amp; Kits
                  </Link>
                  <Link
                    to="/services"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-700"
                  >
                    IT Services
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Stats / Trust Strip */}
        <div
          aria-label="Platform highlights"
          className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:grid-cols-4 lg:gap-6"
        >
          {trustStats.map((stat, idx) => (
            <div
              key={stat.id || stat.label || idx}
              className="flex flex-col items-start rounded-xl bg-slate-50/70 p-4 transition hover:bg-indigo-50/60"
            >
              <span className="text-2xl font-extrabold tracking-tight text-indigo-700 sm:text-3xl">
                {stat.value}
              </span>
              <span className="mt-1 text-sm font-semibold text-slate-900">{stat.label}</span>
              {stat.sublabel && <span className="mt-0.5 text-xs text-slate-500">{stat.sublabel}</span>}
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================
          SCROLL 2: CORE OFFERINGS (FEATURED INTERNSHIPS & POPULAR NOTES)
         ================================================================ */}
      <section className="space-y-16">
        {/* Featured Virtual Internships */}
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                Virtual Internships
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Featured Internship Domains
              </h2>
              <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                Structured, remote, project-based tracks designed to build portfolio proof with
                mentor evaluation and QR-verified certification.
              </p>
            </div>
            <Link
              to="/internships"
              className="inline-flex shrink-0 items-center text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              View All Internships <span className="ml-1" aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {internships.map((track) => (
              <article
                key={track.id}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {track.domain}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">{track.duration}</span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 transition-colors group-hover:text-indigo-700">
                  {track.title}
                </h3>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {track.description}
                </p>

                {track.skills && track.skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {track.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Program Fee</p>
                    <p className="text-lg font-extrabold text-slate-900">{formatINR(track.fee)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <Link
                        to="/admin"
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                      >
                        Manage in Admin
                      </Link>
                    ) : isEmployee ? (
                      <Link
                        to={track.to}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                      >
                        View Only / Preview
                      </Link>
                    ) : (
                      <>
                        <Link
                          to={track.to}
                          className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-800 hover:underline"
                        >
                          Details
                        </Link>
                        <Link
                          to={track.to}
                          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                        >
                          Apply Now
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Popular Digital Notes & Project Kits */}
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Digital Store
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Popular Notes &amp; Project Kits
              </h2>
              <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                Concise PDF revision packs and ready-to-run starter kits with protected dashboard
                downloads and transparent INR pricing.
              </p>
            </div>
            <Link
              to="/notes"
              className="inline-flex shrink-0 items-center text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              Browse All Resources <span className="ml-1" aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {notes.map((item) => (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md"
              >
                {/* Clean visual card header */}
                <div className="flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50/70 px-5 py-3.5 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-700">{item.subject}</span>
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                    {item.previewBadge}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-base font-bold text-slate-900 transition-colors group-hover:text-indigo-700">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {item.description}
                  </p>
                  <p className="mt-3 text-[11px] font-medium text-slate-500">{item.meta}</p>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-extrabold text-slate-900">
                        {formatINR(item.price)}
                      </span>
                      {item.originalPrice > item.price && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatINR(item.originalPrice)}
                        </span>
                      )}
                    </div>
                    {isAdmin ? (
                      <Link
                        to="/admin"
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                      >
                        Manage in Admin
                      </Link>
                    ) : isEmployee ? (
                      <Link
                        to={item.to}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                      >
                        View Only / Preview
                      </Link>
                    ) : (
                      <Link
                        to={item.to}
                        className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Buy Now
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          SCROLL 3: IT SERVICES, HOW IT WORKS & WHY CHOOSE US
         ================================================================ */}
      <section className="space-y-16">
        {/* IT Services Showcase */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                IT Services &amp; Delivery
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Software Solutions Built to Ship
              </h2>
              <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                Partner with {BRAND_NAME} for reliable web engineering, custom portals, and
                academic or business automation tailored to your timeline.
              </p>
            </div>
            <Link
              to="/services"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600"
            >
              Request a Quote →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {itServices.map((service, idx) => (
              <article
                key={service.id || service.title || idx}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-6 transition hover:-translate-y-0.5 hover:border-sky-300 hover:bg-white hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                  <ServiceIcon name={service.icon} />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{service.title}</h3>
                {service.tagline && (
                  <p className="text-xs font-semibold text-indigo-600">{service.tagline}</p>
                )}
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">
                  {service.description}
                </p>

                {Array.isArray(service.deliverables) && service.deliverables.length > 0 && (
                  <ul className="mt-4 space-y-1.5 border-t border-slate-200/80 pt-4 text-xs text-slate-700">
                    {service.deliverables.map((del) => (
                      <li key={del} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        <span>{del}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-500">
                    {service.timeline ? `Est. ${service.timeline}` : ''}
                  </span>
                  <Link
                    to={service.link || service.to || '/services'}
                    className="font-semibold text-indigo-600 transition hover:text-indigo-800 hover:underline"
                  >
                    Enquire Now →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* How It Works — 4-Step Horizontal Timeline */}
        <div className="space-y-8">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Simple Process
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How {BRAND_SHORT_NAME} Works
            </h2>
            <p className="text-sm text-slate-600 sm:text-base">
              A transparent 4-step journey from enrollment to a publicly verifiable credential.
            </p>
          </div>

          <div className="relative">
            {/* Horizontal connecting line on desktop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-9 hidden h-0.5 bg-gradient-to-r from-indigo-200 via-sky-300 to-emerald-200 lg:block"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {howItWorks.map((item, idx) => (
                <div
                  key={item.stepNumber || item.step || idx}
                  className="relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <div className="mb-4 flex items-center gap-3">
                    <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white ring-4 ring-indigo-50">
                      {item.stepNumber || item.step || `0${idx + 1}`}
                    </span>
                    {idx < howItWorks.length - 1 && (
                      <span className="hidden text-xs font-semibold text-indigo-400 lg:hidden sm:inline" aria-hidden="true">
                        Next →
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Why Choose Nexa Feature Cards */}
        <div className="space-y-6">
          <div className="space-y-2 text-center">
            <span className="inline-flex rounded-full bg-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-700">
              Built for Trust &amp; Outcomes
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Why Choose {BRAND_SHORT_NAME}
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {whyChooseNexa.map((feature, idx) => (
              <article
                key={feature.id || feature.title || idx}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <FeatureIcon name={feature.icon} />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          SCROLL 4: TESTIMONIALS, VERIFY BANNER, FAQ & FINAL CTA
         ================================================================ */}
      <section className="space-y-16">
        {/* Student Testimonials Carousel / Grid */}
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                Student &amp; Client Feedback
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Trusted by Learners &amp; Builders
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevTestimonial}
                aria-label="Previous testimonials"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                ←
              </button>
              <button
                type="button"
                onClick={handleNextTestimonial}
                aria-label="Next testimonials"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                →
              </button>
              <Link
                to="/testimonials"
                className="ml-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                See All
              </Link>
            </div>
          </div>

          <div
            className="overflow-hidden"
            onMouseEnter={() => setIsCarouselPaused(true)}
            onMouseLeave={() => setIsCarouselPaused(false)}
            onFocus={() => setIsCarouselPaused(true)}
            onBlur={() => setIsCarouselPaused(false)}
          >
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{
                transform: `translateX(-${(testimonialIndex * 100) / cardsPerView}%)`,
              }}
            >
              {testimonials.map((item, idx) => (
                <div
                  key={`${item.id || item.name}-${idx}`}
                  className="w-full shrink-0 px-2.5 md:w-1/2 lg:w-1/3"
                >
                  <figure className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                    <div className="space-y-3">
                      <StarRow count={item.rating} />
                      <blockquote className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        &ldquo;{item.message || item.quote}&rdquo;
                      </blockquote>
                    </div>
                    <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                        {getInitials(item.name)}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[item.role, item.companyOrCollege].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                    </figcaption>
                  </figure>
                </div>
              ))}
            </div>
          </div>

          {/* Pagination Dots */}
          {maxTestimonialIndex > 0 && (
            <div className="flex justify-center gap-1.5" aria-label="Testimonial slides">
              {Array.from({ length: maxTestimonialIndex + 1 }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTestimonialIndex(idx)}
                  aria-label={`Show testimonial slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === testimonialIndex
                      ? 'w-6 bg-indigo-600 dark:bg-indigo-400'
                      : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Quick Certificate Verification Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-lg sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
                Public Credential Registry
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Verify a {BRAND_SHORT_NAME} Certificate Instantly
              </h2>
              <p className="text-sm text-slate-300">
                Employers, colleges, and students can validate authenticity using any Certificate ID
                (e.g., <span className="font-mono text-white">{CERTIFICATE_PREFIX}2026-0001</span>).
                Personal contact details are never exposed.
              </p>
            </div>

            <form onSubmit={handleQuickVerify} className="w-full max-w-md space-y-2">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={certQuery}
                  onChange={(e) => {
                    setCertQuery(e.target.value)
                    if (certError) setCertError('')
                  }}
                  placeholder={`Enter ID (e.g., ${CERTIFICATE_PREFIX}2026-0001)`}
                  aria-label="Certificate ID"
                  className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-3 font-mono text-sm text-white placeholder-slate-400 outline-none transition focus:border-indigo-400 focus:bg-white/15"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-400"
                >
                  Verify ID →
                </button>
              </div>
              {certError && <p className="text-xs text-amber-300">{certError}</p>}
            </form>
          </div>
        </div>

        {/* Compact FAQ Accordion */}
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-2 text-center">
            <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              FAQ
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-slate-600">
              Quick answers about internships, study notes, payments, and certificates.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const faqKey = faq._id || faq.id || `faq-${idx}`
              const isOpen = openFaqId === faqKey
              const panelId = `faq-panel-${faqKey}`
              return (
                <div
                  key={faqKey}
                  className={`rounded-2xl border bg-white transition ${
                    isOpen ? 'border-indigo-300 shadow-xs' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqId(isOpen ? '' : faqKey)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm font-semibold text-slate-900 sm:text-base">
                      {faq.question}
                    </span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base font-bold text-slate-600 transition-transform ${
                        isOpen ? 'rotate-45 bg-indigo-100 text-indigo-700' : ''
                      }`}
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="border-t border-slate-100 px-5 pb-4 pt-3 text-sm leading-relaxed text-slate-600"
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <p className="text-center text-sm text-slate-500">
            Have more questions?{' '}
            <Link to="/faq" className="font-semibold text-indigo-600 hover:underline">
              Visit full FAQ
            </Link>{' '}
            or{' '}
            <Link to="/contact" className="font-semibold text-indigo-600 hover:underline">
              contact support
            </Link>
            .
          </p>
        </div>

        {/* Newsletter & Final CTA Section */}
        <div className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-600 via-indigo-700 to-sky-700 p-6 text-white shadow-md sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Ready to Start Your Next Project or Internship?
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
                Join learners and businesses growing with {BRAND_NAME}. Subscribe for new cohort
                openings, fresh study notes, and engineering guides.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 shadow-xs transition hover:bg-indigo-50"
                >
                  Create Free Account
                </Link>
                <Link
                  to="/internships"
                  className="inline-flex items-center justify-center rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Explore Tracks
                </Link>
              </div>
            </div>

            <form
              onSubmit={handleSubscribe}
              className="space-y-3 rounded-2xl bg-white/10 p-5 backdrop-blur-xs lg:col-span-5"
            >
              <p className="text-sm font-bold text-white">Get Cohort &amp; Resource Alerts</p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Email address for newsletter"
                  className="flex-1 rounded-xl border border-white/25 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-300"
                />
                <button
                  type="submit"
                  disabled={nlSubmitting}
                  className="shrink-0 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {nlSubmitting ? 'Saving...' : 'Subscribe'}
                </button>
              </div>
              {nlStatus.text ? (
                <p
                  className={`text-xs font-medium ${
                    nlStatus.type === 'success' ? 'text-emerald-200' : 'text-amber-200'
                  }`}
                >
                  {nlStatus.text}
                </p>
              ) : (
                <p className="text-[11px] text-indigo-100/90">
                  No spam. Unsubscribe anytime.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  )
}

export default HomePage
