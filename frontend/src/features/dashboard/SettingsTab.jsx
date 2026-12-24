import { useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ConfirmModal'
import PasswordInput from '../../components/PasswordInput'
import { useAuth } from '../../context/useAuth'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
      <div>
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
      />
    </label>
  )
}

function SettingsTab() {
  const { user, refreshUser } = useAuth()

  const [newEmail, setNewEmail] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailStep, setEmailStep] = useState(Boolean(user?.pendingEmailChange?.email))
  const [emailDevOtp, setEmailDevOtp] = useState('')

  const [newPhone, setNewPhone] = useState('')
  const [phoneOtp, setPhoneOtp] = useState('')
  const [phoneStep, setPhoneStep] = useState(Boolean(user?.pendingPhoneChange?.phone))
  const [phoneDevOtp, setPhoneDevOtp] = useState('')

  const [notif, setNotif] = useState({
    emailUpdates: user?.notificationPreferences?.emailUpdates ?? true,
    taskReminders: user?.notificationPreferences?.taskReminders ?? true,
    paymentAlerts: user?.notificationPreferences?.paymentAlerts ?? true,
    marketingEmails: user?.notificationPreferences?.marketingEmails ?? false,
  })
  const [privacy, setPrivacy] = useState({
    showGithubOnCertificate: user?.privacySettings?.showGithubOnCertificate ?? true,
    showProfileToMentors: user?.privacySettings?.showProfileToMentors ?? true,
  })

  const [reqType, setReqType] = useState('deactivate')
  const [reqReason, setReqReason] = useState('')
  const [confirmRequest, setConfirmRequest] = useState(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const clearAlerts = () => {
    setError('')
    setFeedback('')
  }

  const handleRequestEmailOtp = async (e) => {
    e.preventDefault()
    clearAlerts()
    setBusy('email_req')
    try {
      const { data } = await api.post(ENDPOINTS.users.requestEmailChange, { newEmail })
      setEmailStep(true)
      setEmailDevOtp(data.devOtpPreview || '')
      setFeedback(data.message)
      await refreshUser()
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to request email change.')
    } finally {
      setBusy('')
    }
  }

  const handleConfirmEmailOtp = async (e) => {
    e.preventDefault()
    clearAlerts()
    setBusy('email_conf')
    try {
      const { data } = await api.post(ENDPOINTS.users.confirmEmailChange, { otp: emailOtp })
      setEmailStep(false)
      setNewEmail('')
      setEmailOtp('')
      setEmailDevOtp('')
      setFeedback(data.message || 'Email updated.')
      await refreshUser()
    } catch (err) {
      setError(err.normalizedMessage || 'Invalid or expired code.')
    } finally {
      setBusy('')
    }
  }

  const handleRequestPhoneOtp = async (e) => {
    e.preventDefault()
    clearAlerts()
    setBusy('phone_req')
    try {
      const { data } = await api.post(ENDPOINTS.users.requestPhoneChange, { newPhone })
      setPhoneStep(true)
      setPhoneDevOtp(data.devOtpPreview || '')
      setFeedback(data.message)
      await refreshUser()
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to request mobile change.')
    } finally {
      setBusy('')
    }
  }

  const handleConfirmPhoneOtp = async (e) => {
    e.preventDefault()
    clearAlerts()
    setBusy('phone_conf')
    try {
      const { data } = await api.post(ENDPOINTS.users.confirmPhoneChange, { otp: phoneOtp })
      setPhoneStep(false)
      setNewPhone('')
      setPhoneOtp('')
      setPhoneDevOtp('')
      setFeedback(data.message || 'Mobile number updated.')
      await refreshUser()
    } catch (err) {
      setError(err.normalizedMessage || 'Invalid or expired code.')
    } finally {
      setBusy('')
    }
  }

  const handleSavePreferences = async () => {
    clearAlerts()
    setBusy('prefs')
    try {
      await api.patch(ENDPOINTS.users.preferences, {
        notificationPreferences: notif,
        privacySettings: privacy,
      })
      await refreshUser()
      setFeedback('Notification and privacy preferences saved.')
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to save preferences.')
    } finally {
      setBusy('')
    }
  }

  const handleExport = async (format) => {
    clearAlerts()
    setBusy(`export_${format}`)
    try {
      const response = await api.get(ENDPOINTS.users.exportData(format), {
        responseType: 'blob',
      })
      triggerBlobDownload(response.data, `nexats-personal-data.${format}`)
      setFeedback(`Personal data exported as ${format.toUpperCase()}.`)
    } catch (err) {
      setError(err.normalizedMessage || 'Failed to export personal data.')
    } finally {
      setBusy('')
    }
  }

  const handleAccountRequest = async (type) => {
    clearAlerts()
    if (type !== 'cancel') {
      setConfirmRequest(type)
      return
    }
    await executeAccountRequest('cancel')
  }

  const executeAccountRequest = async (type) => {
    setBusy('account')
    try {
      await api.post(ENDPOINTS.users.accountRequest, { type, reason: reqReason })
      await refreshUser()
      const msg =
        type === 'cancel'
          ? 'Account request cancelled.'
          : `Your ${type} request has been recorded for review.`
      setFeedback(msg)
      toast.success(msg)
      setReqReason('')
    } catch (err) {
      const errMsg = err.normalizedMessage || 'Failed to submit account request.'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      setBusy('')
      setConfirmRequest(null)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    clearAlerts()
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.')
      return
    }
    setBusy('password')
    try {
      await api.post(ENDPOINTS.auth.changePassword, { currentPassword, newPassword })
      toast.success('Password updated successfully!')
      setFeedback('Password updated successfully!')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (err) {
      const errMsg = err.normalizedMessage || 'Failed to update password.'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <h3 className="text-base font-bold text-slate-900">Change Password</h3>
          <p className="text-xs text-slate-500">Update your account password securely.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <PasswordInput
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <PasswordInput
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (6+ chars)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <PasswordInput
            required
            minLength={6}
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy === 'password'}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {busy === 'password' ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      {/* Verified Email & Mobile Change */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">Verified Email Change</h3>
            <p className="text-xs text-slate-500">Current: {user?.email}</p>
          </div>
          <form onSubmit={handleRequestEmailOtp} className="space-y-2.5">
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="New email address"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={busy === 'email_req'}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              {busy === 'email_req' ? 'Sending...' : 'Send Verification Code'}
            </button>
          </form>
          {emailStep && (
            <form
              onSubmit={handleConfirmEmailOtp}
              className="space-y-2.5 border-t border-slate-100 pt-3"
            >
              {emailDevOtp && (
                <p className="rounded bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  Dev preview OTP (SMTP not configured): <strong>{emailDevOtp}</strong>
                </p>
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={busy === 'email_conf'}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy === 'email_conf' ? 'Verifying...' : 'Verify & Update Email'}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">Verified Mobile Change</h3>
            <p className="text-xs text-slate-500">Current: {user?.phone || 'Not set'}</p>
          </div>
          <form onSubmit={handleRequestPhoneOtp} className="space-y-2.5">
            <input
              type="tel"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={busy === 'phone_req'}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              {busy === 'phone_req' ? 'Sending...' : 'Send Verification Code'}
            </button>
          </form>
          {phoneStep && (
            <form
              onSubmit={handleConfirmPhoneOtp}
              className="space-y-2.5 border-t border-slate-100 pt-3"
            >
              {phoneDevOtp && (
                <p className="rounded bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  Dev preview OTP (SMTP not configured): <strong>{phoneDevOtp}</strong>
                </p>
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={phoneOtp}
                onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={busy === 'phone_conf'}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy === 'phone_conf' ? 'Verifying...' : 'Verify & Update Mobile'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Notification & Privacy Preferences */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-base font-bold text-slate-900">Notification Preferences</h3>
            <div className="divide-y divide-slate-100">
              <ToggleRow
                label="Email Updates"
                description="Enrollment confirmations and certificate issued alerts."
                checked={notif.emailUpdates}
                onChange={(v) => setNotif((p) => ({ ...p, emailUpdates: v }))}
              />
              <ToggleRow
                label="Task Reminders"
                description="Weekly assignment deadlines and mentor feedback notices."
                checked={notif.taskReminders}
                onChange={(v) => setNotif((p) => ({ ...p, taskReminders: v }))}
              />
              <ToggleRow
                label="Payment Alerts"
                description="UPI UTR verification status updates."
                checked={notif.paymentAlerts}
                onChange={(v) => setNotif((p) => ({ ...p, paymentAlerts: v }))}
              />
              <ToggleRow
                label="Announcements & Offers"
                description="Occasional updates on new internships and study notes."
                checked={notif.marketingEmails}
                onChange={(v) => setNotif((p) => ({ ...p, marketingEmails: v }))}
              />
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-base font-bold text-slate-900">Privacy Settings</h3>
            <div className="divide-y divide-slate-100">
              <ToggleRow
                label="Show GitHub on Public Certificate"
                description="Display your project repo link on /verify/:certId."
                checked={privacy.showGithubOnCertificate}
                onChange={(v) => setPrivacy((p) => ({ ...p, showGithubOnCertificate: v }))}
              />
              <ToggleRow
                label="Share Academic Profile with Mentors"
                description="Allow assigned mentors to view your college and portfolio links."
                checked={privacy.showProfileToMentors}
                onChange={(v) => setPrivacy((p) => ({ ...p, showProfileToMentors: v }))}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={busy === 'prefs'}
            onClick={handleSavePreferences}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy === 'prefs' ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>

      {/* Personal Data Export */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-slate-900">Export Personal Data</h3>
          <p className="mt-1 text-xs text-slate-500">
            Download a copy of your profile, enrollments, submissions, certificates, and tickets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy === 'export_json'}
            onClick={() => handleExport('json')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            {busy === 'export_json' ? 'Preparing...' : 'Download JSON'}
          </button>
          <button
            type="button"
            disabled={busy === 'export_pdf'}
            onClick={() => handleExport('pdf')}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy === 'export_pdf' ? 'Preparing...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* Account Deactivation / Deletion Request */}
      <div className="space-y-4 rounded-xl border border-red-200 bg-white p-6 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-red-900">
            Account Deactivation / Deletion Request
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Current account status:{' '}
            <strong className="capitalize text-slate-900">
              {(user?.accountStatus || 'active').replace('_', ' ')}
            </strong>
          </p>
        </div>

        {user?.accountStatus && user.accountStatus !== 'active' ? (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>
              A <strong>{user.accountStatus.replace('_', ' ')}</strong> is currently pending admin
              review.
            </p>
            <button
              type="button"
              disabled={busy === 'account'}
              onClick={() => handleAccountRequest('cancel')}
              className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Cancel Request
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="accountReqType"
                  checked={reqType === 'deactivate'}
                  onChange={() => setReqType('deactivate')}
                />
                Deactivate temporarily
              </label>
              <label className="inline-flex items-center gap-2 text-red-700">
                <input
                  type="radio"
                  name="accountReqType"
                  checked={reqType === 'delete'}
                  onChange={() => setReqType('delete')}
                />
                Request permanent deletion
              </label>
            </div>
            <textarea
              rows={2}
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              placeholder="Optional reason for your request..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-400"
            />
            <button
              type="button"
              disabled={busy === 'account'}
              onClick={() => handleAccountRequest(reqType)}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {busy === 'account'
                ? 'Submitting...'
                : reqType === 'delete'
                  ? 'Request Account Deletion'
                  : 'Request Deactivation'}
            </button>
          </div>
        )}
      </div>
      <ConfirmModal
        open={Boolean(confirmRequest)}
        title={`Confirm Account ${confirmRequest === 'deletion' ? 'Deletion' : 'Deactivation'}`}
        message={`Are you sure you want to submit an account ${confirmRequest} request?`}
        confirmText="Submit Request"
        loading={busy === 'account'}
        onCancel={() => setConfirmRequest(null)}
        onConfirm={() => executeAccountRequest(confirmRequest)}
      />
    </div>
  )
}

export default SettingsTab
