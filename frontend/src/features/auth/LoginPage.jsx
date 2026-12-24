import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import CaptchaBox from '../../components/CaptchaBox'
import GoogleAuthButton from '../../components/GoogleAuthButton'
import PasswordInput from '../../components/PasswordInput'
import { BRAND_SHORT_NAME } from '../../constants/brand'
import { useAuth } from '../../context/useAuth'

function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaAnswer, setCaptchaAnswer] = useState('')
  const [captchaRefresh, setCaptchaRefresh] = useState(0)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    if (!captchaAnswer.trim()) {
      setError('Please complete the CAPTCHA challenge.')
      return
    }

    setSubmitting(true)
    try {
      const { user } = await login({
        email: email.trim(),
        password,
        captchaToken,
        captchaAnswer: captchaAnswer.trim(),
      })
      const roleHome =
        user.role === 'admin'
          ? '/admin'
          : user.role === 'employee'
            ? '/employee'
            : '/'
      const redirectParam = new URLSearchParams(location.search).get('redirect')
      const safeRedirectParam =
        redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
          ? redirectParam
          : ''
      const requestedPath = location.state?.from?.pathname || safeRedirectParam
      const canReturnToRequested =
        requestedPath &&
        ((requestedPath.startsWith('/admin') && user.role === 'admin') ||
          (requestedPath.startsWith('/employee') &&
            (user.role === 'employee' || user.role === 'admin')) ||
          (requestedPath.startsWith('/dashboard') && user.role === 'student') ||
          (!requestedPath.startsWith('/admin') &&
            !requestedPath.startsWith('/employee') &&
            !requestedPath.startsWith('/dashboard')))
      navigate(canReturnToRequested ? requestedPath : roleHome, { replace: true })
    } catch (err) {
      setError(err.normalizedMessage || 'Unable to sign in. Please try again.')
      setCaptchaRefresh((c) => c + 1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Welcome Back
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Sign in to {BRAND_SHORT_NAME}
        </h1>
        <p className="text-sm text-slate-600">
          Access your dashboard, internship applications, and certificates.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <GoogleAuthButton label="Continue with Google" />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 shrink-0 text-xs font-medium text-slate-400">
            or sign in with email
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Forgot Password / Find ID?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <CaptchaBox
            value={captchaAnswer}
            onChange={setCaptchaAnswer}
            onTokenChange={setCaptchaToken}
            refreshTrigger={captchaRefresh}
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <p className="pt-1 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link
              to={`/register${location.search || ''}`}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Register
            </Link>
          </p>
        </form>
      </div>
    </section>
  )
}

export default LoginPage
