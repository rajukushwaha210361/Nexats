import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import CaptchaBox from '../../components/CaptchaBox'
import PasswordInput from '../../components/PasswordInput'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('password') // 'password' | 'find-id'
  const [step, setStep] = useState('request') // 'request' | 'verify' | 'reset'
  const [channel, setChannel] = useState('email') // 'email' | 'mobile'
  const [identifier, setIdentifier] = useState('')
  const [findIdEmail, setFindIdEmail] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaAnswer, setCaptchaAnswer] = useState('')
  const [captchaRefresh, setCaptchaRefresh] = useState(0)

  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [resetToken, setResetToken] = useState('')
  const [maskedEmailHint, setMaskedEmailHint] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [inlineError, setInlineError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const handleRequestOtp = async (e) => {
    e.preventDefault()
    setInlineError('')
    if (!identifier.trim()) {
      const msg = channel === 'email' ? 'Enter your registered email.' : 'Enter your mobile number.'
      setInlineError(msg)
      toast.error(msg)
      return
    }
    if (!captchaAnswer.trim()) {
      const msg = 'Please complete the CAPTCHA challenge.'
      setInlineError(msg)
      toast.error(msg)
      return
    }

    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.auth.recoveryRequestOtp, {
        channel,
        identifier: identifier.trim(),
        captchaToken,
        captchaAnswer: captchaAnswer.trim(),
      })
      toast.success(data.message || '6-digit recovery OTP sent!')
      setCooldown(data.cooldownSeconds || 60)
      setStep('verify')
    } catch (err) {
      const msg = err.normalizedMessage || 'Could not send recovery OTP.'
      setInlineError(msg)
      toast.error(msg)
      setCaptchaRefresh((c) => c + 1)
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Enter the 6-digit OTP.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.auth.recoveryVerifyOtp, {
        channel,
        identifier: identifier.trim(),
        otp: otp.trim(),
      })
      setResetToken(data.resetToken)
      setMaskedEmailHint(data.maskedEmailHint || '')
      toast.success('OTP verified! You can now set a new password.')
      setStep('reset')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Invalid or expired OTP.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await api.post(ENDPOINTS.auth.recoveryResetPassword, {
        resetToken,
        newPassword,
      })
      toast.success('Password reset successfully! Please sign in.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not reset password.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFindId = async (e) => {
    e.preventDefault()
    setInlineError('')
    if (!findIdEmail.trim()) {
      const msg = 'Please enter your registered email address.'
      setInlineError(msg)
      toast.error(msg)
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post(ENDPOINTS.auth.forgotId, {
        email: findIdEmail.trim(),
      })
      toast.success(data.message || 'If an account exists with this email, your User ID has been sent.')
      setFindIdEmail('')
    } catch (err) {
      const msg = err.normalizedMessage || 'Could not process ID recovery request.'
      setInlineError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Account Recovery
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Forgot Password / Find ID
        </h1>
        <p className="text-sm text-slate-600">
          Reset your password via 6-digit OTP or receive your User ID by email.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('password')
              setInlineError('')
            }}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition ${
              mode === 'password'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Forgot Password (OTP)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('find-id')
              setInlineError('')
            }}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition ${
              mode === 'find-id'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Forgot User ID
          </button>
        </div>

        {inlineError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {inlineError}
          </div>
        )}

        {mode === 'find-id' && (
          <form onSubmit={handleFindId} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Registered Email Address
              </label>
              <input
                type="email"
                required
                value={findIdEmail}
                onChange={(e) => setFindIdEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send My ID'}
            </button>
          </form>
        )}

        {/* Step 1: Choose Channel + CAPTCHA + Request OTP */}
        {mode === 'password' && step === 'request' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setChannel('email')
                  setIdentifier('')
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  channel === 'email'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Via Registered Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setChannel('mobile')
                  setIdentifier('')
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  channel === 'mobile'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Via Registered Mobile
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                {channel === 'email' ? 'Registered Email Address' : 'Registered Mobile Number'}
              </label>
              <input
                type={channel === 'email' ? 'email' : 'tel'}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={channel === 'email' ? 'you@example.com' : '+91 9876543210'}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}
            </button>
          </form>
        )}

        {/* Step 2: Verify 6-Digit OTP */}
        {mode === 'password' && step === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-xs text-slate-600">
              Enter the 6-digit OTP sent to{' '}
              <strong className="text-slate-900">{identifier}</strong>. (Valid for 10 minutes.)
            </p>
            <input
              type="text"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit OTP"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-widest outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Verify OTP'}
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="font-semibold text-slate-600 hover:underline"
              >
                ← Change {channel === 'email' ? 'Email' : 'Mobile'}
              </button>
              <span className="text-slate-500">
                {cooldown > 0 ? (
                  `Resend available in ${cooldown}s`
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCaptchaRefresh((c) => c + 1)
                      setStep('request')
                    }}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Resend OTP
                  </button>
                )}
              </span>
            </div>
          </form>
        )}

        {/* Step 3: Masked Login ID Hint + Reset Password */}
        {mode === 'password' && step === 'reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            {maskedEmailHint && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <strong>Your Login ID Hint:</strong>{' '}
                <span className="font-mono font-bold">{maskedEmailHint}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">New Password</label>
              <PasswordInput
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <PasswordInput
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Updating Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        <p className="border-t border-slate-100 pt-3 text-center text-sm text-slate-600">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </section>
  )
}

export default ForgotPasswordPage
