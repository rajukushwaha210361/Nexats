import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Briefcase, Calendar, CheckCircle2, Lock, MapPin, Search, X } from 'lucide-react'
import { BRAND_NAME, BRAND_SHORT_NAME, SUPPORT_EMAIL } from '../constants/brand'
import { useAuth } from '../context/useAuth'
import api from '../services/api'
import { ENDPOINTS } from '../services/endpoints'

const FILTER_PILLS = ['All', 'Full-Time', 'Part-Time', 'Internship', 'Contract', 'Remote']

const STATUS_BADGE = {
  applied: 'bg-slate-100 text-slate-700',
  shortlisted: 'bg-indigo-100 text-indigo-800',
  interview: 'bg-amber-100 text-amber-800',
  hired: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
}

function CareersPage() {
  const { idOrSlug } = useParams()
  const navigate = useNavigate()
  const { user, isAuthenticated, isAdmin, isEmployee, isStudent } = useAuth()
  const isStaff = isAdmin || isEmployee

  const [jobs, setJobs] = useState([])
  const [fetchedJob, setFetchedJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [myAppsByJobId, setMyAppsByJobId] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    fullName: null,
    applicantEmail: null,
    phone: null,
    resumeUrl: '',
    linkedinUrl: null,
    portfolioUrl: null,
    coverNote: '',
  })

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.careers.jobs)
      .then(({ data }) => {
        if (!cancelled) setJobs(data.jobs || [])
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load open positions.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isAuthenticated || !isStudent) return
    let cancelled = false
    api
      .get(ENDPOINTS.careers.myApplications)
      .then(({ data }) => {
        if (cancelled) return
        const map = {}
        for (const app of data.applications || []) {
          const jId = app.jobId?._id || app.jobId
          if (jId) map[String(jId)] = app
        }
        setMyAppsByJobId(map)
      })
      .catch(() => {
        // Ignore non-critical error when loading existing application badges
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isStudent])

  // Fetch single job if deep-linked via /careers/:idOrSlug and not yet in jobs list
  useEffect(() => {
    if (!idOrSlug) return
    const exists = jobs.some(
      (j) => j.slug === idOrSlug || String(j._id) === String(idOrSlug),
    )
    if (exists) return
    let cancelled = false
    api
      .get(ENDPOINTS.careers.jobDetail(idOrSlug))
      .then(({ data }) => {
        if (!cancelled && data.job) setFetchedJob(data.job)
      })
      .catch(() => {
        if (!cancelled) toast.error('Job opening not found or no longer active.')
      })
    return () => {
      cancelled = true
    }
  }, [idOrSlug, jobs])

  const selectedJob = useMemo(() => {
    if (!idOrSlug) return null
    const fromList = jobs.find(
      (j) => j.slug === idOrSlug || String(j._id) === String(idOrSlug),
    )
    if (fromList) return fromList
    if (fetchedJob && (fetchedJob.slug === idOrSlug || String(fetchedJob._id) === String(idOrSlug))) {
      return fetchedJob
    }
    return null
  }, [idOrSlug, jobs, fetchedJob])

  const effectiveForm = useMemo(
    () => ({
      fullName: form.fullName ?? user?.name ?? '',
      applicantEmail: form.applicantEmail ?? user?.email ?? '',
      phone: form.phone ?? user?.phone ?? '',
      resumeUrl: form.resumeUrl,
      linkedinUrl: form.linkedinUrl ?? user?.linkedinUrl ?? '',
      portfolioUrl: form.portfolioUrl ?? user?.portfolioUrl ?? user?.githubUrl ?? '',
      coverNote: form.coverNote,
    }),
    [form, user],
  )

  const openJobDrawer = (job) => {
    navigate(`/careers/${job.slug || job._id}`)
  }

  const closeJobDrawer = () => {
    setFetchedJob(null)
    if (idOrSlug) navigate('/careers')
  }

  const redirectToLoginForJob = (job) => {
    toast('Please login to apply for this job')
    const target = `/careers/${job?.slug || job?._id || ''}`
    navigate(`/login?redirect=${encodeURIComponent(target)}`)
  }

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return jobs.filter((job) => {
      const matchesFilter =
        activeFilter === 'All' ||
        (activeFilter === 'Remote'
          ? String(job.location || '').toLowerCase().includes('remote')
          : String(job.jobType || '').toLowerCase() === activeFilter.toLowerCase())

      if (!matchesFilter) return false
      if (!q) return true

      const haystack = [
        job.title,
        job.department,
        job.location,
        job.jobType,
        job.experience,
        job.description,
        ...(job.requirements || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [jobs, search, activeFilter])

  const handleApply = async (e) => {
    e.preventDefault()
    if (!selectedJob) return
    if (!isAuthenticated) {
      redirectToLoginForJob(selectedJob)
      return
    }
    if (isStaff) {
      toast.error('Admin and employee accounts cannot apply for jobs.')
      return
    }

    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.careers.apply(selectedJob._id), effectiveForm)
      toast.success(`Application submitted for ${selectedJob.title}!`)
      if (data.application) {
        setMyAppsByJobId((prev) => ({
          ...prev,
          [String(selectedJob._id)]: data.application,
        }))
      }
      setForm({
        fullName: null,
        applicantEmail: null,
        phone: null,
        resumeUrl: '',
        linkedinUrl: null,
        portfolioUrl: null,
        coverNote: '',
      })
    } catch (err) {
      toast.error(err.normalizedMessage || 'Failed to submit application.')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedApplication = selectedJob ? myAppsByJobId[String(selectedJob._id)] : null

  return (
    <section className="space-y-8">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 px-6 py-10 text-white shadow-sm sm:px-10 sm:py-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
          <Briefcase className="h-3.5 w-3.5" />
          Careers at {BRAND_SHORT_NAME}
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          Build Your Career at {BRAND_NAME}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-indigo-100 sm:text-base">
          Join our engineering, design, mentoring, and operations teams building practical tech
          education and IT solutions.
        </p>

        {/* Search & Filter Bar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role, department, skill, or location..."
              className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-indigo-200/70 focus:border-indigo-300 focus:bg-white/15 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => setActiveFilter(pill)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeFilter === pill
                  ? 'bg-white text-indigo-900 shadow-xs'
                  : 'bg-white/10 text-indigo-100 hover:bg-white/20'
              }`}
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      {/* Job Listings */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No open roles match your filter right now. Check back soon or email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-indigo-600 hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredJobs.map((job) => {
            const existingApp = myAppsByJobId[String(job._id)]
            return (
              <article
                key={job._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                      {job.department}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                      {job.jobType}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                      <MapPin className="h-3 w-3" />
                      {job.location}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{job.title}</h2>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      Experience: {job.experience || 'Fresher'}
                      {job.salaryRange ? ` • ${job.salaryRange}` : ''}
                    </p>
                  </div>

                  <p className="line-clamp-2 text-sm text-slate-600">{job.description}</p>

                  {job.requirements?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {job.requirements.slice(0, 3).map((req, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {req}
                        </span>
                      ))}
                      {job.requirements.length > 3 && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          +{job.requirements.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    {job.deadline ? (
                      <>
                        <Calendar className="h-3.5 w-3.5" />
                        Apply by {new Date(job.deadline).toLocaleDateString()}
                      </>
                    ) : (
                      'Open until filled'
                    )}
                  </span>

                  <div className="flex items-center gap-2">
                    {existingApp ? (
                      <Link
                        to="/dashboard/job-applications"
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                          STATUS_BADGE[existingApp.status] || STATUS_BADGE.applied
                        }`}
                      >
                        Applied • {existingApp.status}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openJobDrawer(job)}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                      >
                        View Details &amp; Apply
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Job Details & Apply Drawer */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
          onClick={closeJobDrawer}
        >
          <div
            className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                    {selectedJob.department}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                    {selectedJob.jobType}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                    {selectedJob.location}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900">{selectedJob.title}</h2>
                <p className="text-xs text-slate-500">
                  Experience: {selectedJob.experience || 'Fresher'}
                  {selectedJob.salaryRange ? ` • Compensation: ${selectedJob.salaryRange}` : ''}
                  {selectedJob.deadline
                    ? ` • Deadline: ${new Date(selectedJob.deadline).toLocaleDateString()}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={closeJobDrawer}
                aria-label="Close job details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 p-6">
              <div className="space-y-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Role Overview
                </h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {selectedJob.description}
                </p>
              </div>

              {selectedJob.requirements?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                    Requirements &amp; Responsibilities
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-600">
                    {selectedJob.requirements.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!isAuthenticated ? (
                <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                    <Lock className="h-4 w-4 text-indigo-600" />
                    Login Required to Apply
                  </div>
                  <p className="text-xs text-indigo-900/80">
                    Please sign in to your {BRAND_SHORT_NAME} student account to submit your
                    application and track its status in your dashboard.
                  </p>
                  <button
                    type="button"
                    onClick={() => redirectToLoginForJob(selectedJob)}
                    className="inline-flex items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Login to Apply
                  </button>
                </div>
              ) : isStaff ? (
                <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  <p className="font-semibold">Application Restricted</p>
                  <p className="text-xs text-amber-800">
                    Admin and employee accounts cannot apply for or submit job applications.
                  </p>
                  <Link
                    to={isAdmin ? '/admin/careers' : '/employee/careers'}
                    className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Manage Careers →
                  </Link>
                </div>
              ) : selectedApplication ? (
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-emerald-950">
                      You have already applied for this role
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                        STATUS_BADGE[selectedApplication.status] || STATUS_BADGE.applied
                      }`}
                    >
                      Applied • {selectedApplication.status}
                    </span>
                  </div>
                  {selectedApplication.candidateMessage && (
                    <p className="rounded-lg bg-white p-3 text-xs text-slate-700">
                      {selectedApplication.candidateMessage}
                    </p>
                  )}
                  <Link
                    to="/dashboard/job-applications"
                    className="inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    View in My Job Applications →
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={handleApply}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Apply for this Position</h3>
                    <p className="text-xs text-slate-500">
                      Share your details and an external Resume URL (Google Drive, Cloudinary PDF,
                      etc.).
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      placeholder="Full Name *"
                      value={effectiveForm.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email Address *"
                      value={effectiveForm.applicantEmail}
                      onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Phone Number"
                      value={effectiveForm.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      required
                      type="url"
                      placeholder="Resume URL (Drive / Cloudinary PDF) *"
                      value={effectiveForm.resumeUrl}
                      onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="url"
                      placeholder="LinkedIn URL"
                      value={effectiveForm.linkedinUrl}
                      onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Portfolio / GitHub URL"
                      value={effectiveForm.portfolioUrl}
                      onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <textarea
                    rows={3}
                    placeholder="Short cover note (why you're a great fit)"
                    value={effectiveForm.coverNote}
                    onChange={(e) => setForm({ ...form, coverNote: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeJobDrawer}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {submitting ? 'Submitting...' : 'Submit Application'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default CareersPage
