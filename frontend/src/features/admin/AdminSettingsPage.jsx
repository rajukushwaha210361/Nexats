import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useSite } from '../../context/useSite'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'
import AdminHomePage from './AdminHomePage'

const CMS_TABS = [
  { id: 'global', label: 'Global Settings' },
  { id: 'homepage', label: 'Homepage Content' },
  { id: 'pages', label: 'Pages & Policies' },
]

function AdminSettingsPage() {
  const { refreshSite } = useSite()
  const [cmsTab, setCmsTab] = useState('global')
  const [settings, setSettings] = useState(null)
  const [pages, setPages] = useState([])
  const [activeSlug, setActiveSlug] = useState('about')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.get(ENDPOINTS.admin.settings), api.get(ENDPOINTS.admin.pages)])
      .then(([setRes, pagesRes]) => {
        if (cancelled) return
        setSettings(setRes.data?.settings || null)
        const list = pagesRes.data?.pages || []
        setPages(list)
        if (list.length > 0 && !list.some((p) => p.slug === 'about')) {
          setActiveSlug(list[0].slug)
        }
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load site settings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleSaveGlobal = async (e) => {
    e.preventDefault()
    if (!settings) return
    setSaving(true)
    try {
      const { data } = await api.put(ENDPOINTS.admin.siteSettings, settings)
      setSettings(data.settings)
      await refreshSite()
      toast.success('Global site settings saved!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not save site settings.')
    } finally {
      setSaving(false)
    }
  }

  const activePage = pages.find((p) => p.slug === activeSlug) || null

  const updateActivePageField = (field, value) => {
    setPages((prev) =>
      prev.map((p) => (p.slug === activeSlug ? { ...p, [field]: value } : p)),
    )
  }

  const updatePageSection = (idx, field, value) => {
    setPages((prev) =>
      prev.map((p) => {
        if (p.slug !== activeSlug) return p
        const sections = [...(p.sections || [])]
        sections[idx] = { ...sections[idx], [field]: value }
        return { ...p, sections }
      }),
    )
  }

  const addPageSection = () => {
    setPages((prev) =>
      prev.map((p) =>
        p.slug === activeSlug
          ? {
              ...p,
              sections: [
                ...(p.sections || []),
                { heading: 'New Section', body: 'Enter section content...' },
              ],
            }
          : p,
      ),
    )
  }

  const removePageSection = (idx) => {
    setPages((prev) =>
      prev.map((p) => {
        if (p.slug !== activeSlug) return p
        const sections = [...(p.sections || [])]
        sections.splice(idx, 1)
        return { ...p, sections }
      }),
    )
  }

  const handleSavePage = async (e) => {
    e.preventDefault()
    if (!activePage) return
    setSaving(true)
    try {
      const { data } = await api.put(ENDPOINTS.admin.pageBySlug(activePage.slug), activePage)
      setPages((prev) =>
        prev.map((p) => (p.slug === activePage.slug ? data.page : p)),
      )
      toast.success(`Saved "${activePage.title}" page!`)
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not save page content.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !settings) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading Site CMS &amp; Settings...
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Site CMS &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage global branding, contact details, social links, footer, UPI/QR payment config,
          homepage sections, and policy pages.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {CMS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCmsTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              cmsTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GLOBAL SETTINGS */}
      {cmsTab === 'global' && (
        <form onSubmit={handleSaveGlobal} className="space-y-6">
          {/* Brand Info */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Brand Information</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Company Name</label>
                <input
                  type="text"
                  value={settings.companyName || ''}
                  onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Short Brand Name</label>
                <input
                  type="text"
                  value={settings.shortName || ''}
                  onChange={(e) => setSettings({ ...settings, shortName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Tagline</label>
                <input
                  type="text"
                  value={settings.tagline || ''}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Logo URL (Cloudinary)</label>
                <input
                  type="url"
                  value={settings.logoUrl || ''}
                  onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                  placeholder="https://res.cloudinary.com/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Favicon URL</label>
                <input
                  type="url"
                  value={settings.faviconUrl || ''}
                  onChange={(e) => setSettings({ ...settings, faviconUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Contact & Social */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Contact &amp; Social Links</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Support Email</label>
                <input
                  type="email"
                  value={settings.contact?.supportEmail || settings.contact?.email || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, supportEmail: e.target.value, email: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Info Email</label>
                <input
                  type="email"
                  value={settings.contact?.infoEmail || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, infoEmail: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">WhatsApp Number</label>
                <input
                  type="text"
                  value={settings.contact?.whatsapp || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, whatsapp: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Office Hours</label>
                <input
                  type="text"
                  value={settings.contact?.officeHours || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, officeHours: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Operating Address</label>
                <input
                  type="text"
                  value={settings.contact?.address || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contact: { ...settings.contact, address: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {['linkedin', 'instagram', 'youtube', 'twitter', 'github'].map((net) => (
                <div key={net} className="space-y-1">
                  <label className="text-xs font-semibold capitalize text-slate-600">
                    {net} URL
                  </label>
                  <input
                    type="url"
                    value={settings.socialLinks?.[net] || ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinks: { ...settings.socialLinks, [net]: e.target.value },
                      })
                    }
                    placeholder={`https://${net}.com/...`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Announcement Bar, Footer & Payment Config */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">Announcement Bar &amp; Footer</h2>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(settings.announcementBar?.enabled)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      announcementBar: { ...settings.announcementBar, enabled: e.target.checked },
                    })
                  }
                />
                Enable Top Announcement Bar
              </label>
              <input
                type="text"
                placeholder="Announcement text (e.g., New MERN Cohort Open!)"
                value={settings.announcementBar?.text || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBar: { ...settings.announcementBar, text: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Announcement link (/internships)"
                value={settings.announcementBar?.link || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBar: { ...settings.announcementBar, link: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Footer description"
                value={settings.footer?.description || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    footer: { ...settings.footer, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Footer copyright text"
                value={settings.footer?.copyrightText || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    footer: { ...settings.footer, copyrightText: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">UPI &amp; Payment Configuration</h2>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">UPI ID</label>
                <input
                  type="text"
                  value={settings.paymentConfig?.upiId || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentConfig: { ...settings.paymentConfig, upiId: e.target.value },
                    })
                  }
                  placeholder="nexats@upi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">
                  QR Code Image URL (Cloudinary)
                </label>
                <input
                  type="url"
                  value={settings.paymentConfig?.qrCodeUrl || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentConfig: { ...settings.paymentConfig, qrCodeUrl: e.target.value },
                    })
                  }
                  placeholder="https://res.cloudinary.com/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Payment Instructions</label>
                <textarea
                  rows={2}
                  value={settings.paymentConfig?.instructions || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentConfig: { ...settings.paymentConfig, instructions: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 pt-2 text-sm font-medium text-red-700">
                <input
                  type="checkbox"
                  checked={Boolean(settings.maintenanceMode)}
                  onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                />
                Enable Maintenance Mode
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Global Settings'}
          </button>
        </form>
      )}

      {/* TAB 2: HOMEPAGE CONTENT */}
      {cmsTab === 'homepage' && <AdminHomePage embedded />}

      {/* TAB 3: PAGES & POLICIES */}
      {cmsTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setActiveSlug(p.slug)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  activeSlug === p.slug
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {p.slug.replace('-', ' ')}
              </button>
            ))}
          </div>

          {activePage && (
            <form
              onSubmit={handleSavePage}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Badge"
                  value={activePage.badge || ''}
                  onChange={(e) => updateActivePageField('badge', e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Page Title"
                  value={activePage.title || ''}
                  onChange={(e) => updateActivePageField('title', e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Subtitle / Intro"
                  value={activePage.subtitle || ''}
                  onChange={(e) => updateActivePageField('subtitle', e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Content Blocks ({activePage.sections?.length || 0})
                  </p>
                  <button
                    type="button"
                    onClick={addPageSection}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    + Add Block
                  </button>
                </div>

                {(activePage.sections || []).map((sec, idx) => (
                  <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Section Heading"
                        value={sec.heading || ''}
                        onChange={(e) => updatePageSection(idx, 'heading', e.target.value)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => removePageSection(idx)}
                        className="rounded border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      required
                      placeholder="Section Body"
                      value={sec.body || ''}
                      onChange={(e) => updatePageSection(idx, 'body', e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Page Content'}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminSettingsPage
