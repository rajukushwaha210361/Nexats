import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useSite } from '../../context/useSite'
import api from '../../services/api'
import { ENDPOINTS } from '../../services/endpoints'

const SECTION_TABS = [
  { id: 'hero', label: 'Hero Section' },
  { id: 'trustStats', label: 'Trust Stats' },
  { id: 'itServices', label: 'IT Services' },
  { id: 'howItWorks', label: 'How It Works' },
  { id: 'whyChooseNexa', label: 'Why Choose Nexa' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'faqs', label: 'FAQs' },
]

const NEW_ITEM_TEMPLATE = {
  trustStats: () => ({ value: '100+', label: 'New Stat', sublabel: '', icon: 'sparkles' }),
  itServices: (len) => ({
    title: 'New IT Service',
    tagline: '',
    description: 'Service description...',
    deliverables: ['Requirement Analysis', 'Clean Delivery'],
    timeline: '2–4 Weeks',
    icon: 'globe',
    link: '/services',
    order: len + 1,
    isActive: true,
  }),
  howItWorks: (len) => ({
    stepNumber: String(len + 1).padStart(2, '0'),
    title: 'New Step',
    description: 'Step description...',
    icon: 'check',
  }),
  whyChooseNexa: () => ({
    title: 'New Feature',
    description: 'Feature description...',
    icon: 'shield',
  }),
  testimonials: () => ({
    name: 'Student Name',
    role: 'B.Tech CSE',
    companyOrCollege: 'College / Company',
    message: 'Great experience with Nexa Technoservices!',
    rating: 5,
    avatar: '',
    isActive: true,
  }),
  faqs: (len) => ({
    question: 'New question?',
    answer: 'Answer here...',
    order: len + 1,
    isActive: true,
  }),
}

function AdminHomePage({ embedded = false }) {
  const { refreshSite } = useSite()
  const [content, setContent] = useState(null)
  const [activeTab, setActiveTab] = useState('hero')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get(ENDPOINTS.admin.home)
      .then(({ data }) => {
        if (!cancelled) setContent(data.content || null)
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.normalizedMessage || 'Failed to load homepage content.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const updateHeroField = (field, value) => {
    setContent((prev) => ({
      ...prev,
      hero: { ...(prev?.hero || {}), [field]: value },
    }))
  }

  const updateHeroCta = (ctaKey, field, value) => {
    setContent((prev) => ({
      ...prev,
      hero: {
        ...(prev?.hero || {}),
        [ctaKey]: { ...(prev?.hero?.[ctaKey] || {}), [field]: value },
      },
    }))
  }

  const updateArrayItem = (section, index, field, value) => {
    setContent((prev) => {
      const list = [...(prev?.[section] || [])]
      list[index] = { ...list[index], [field]: value }
      return { ...prev, [section]: list }
    })
  }

  const addArrayItem = (section) => {
    setContent((prev) => {
      const list = [...(prev?.[section] || [])]
      const factory = NEW_ITEM_TEMPLATE[section]
      list.push(factory ? factory(list.length) : {})
      return { ...prev, [section]: list }
    })
  }

  const removeArrayItem = (section, index) => {
    setContent((prev) => {
      const list = [...(prev?.[section] || [])]
      list.splice(index, 1)
      return { ...prev, [section]: list }
    })
  }

  const moveArrayItem = (section, index, direction) => {
    setContent((prev) => {
      const list = [...(prev?.[section] || [])]
      const target = index + direction
      if (target < 0 || target >= list.length) return prev
      const [moved] = list.splice(index, 1)
      list.splice(target, 0, moved)
      return { ...prev, [section]: list }
    })
  }

  const handleSaveSection = async (section) => {
    if (!content) return
    setSaving(true)
    try {
      const { data } = await api.patch(ENDPOINTS.admin.homeSection(section), {
        data: content[section],
      })
      setContent(data.content)
      await refreshSite()
      toast.success(`Saved ${SECTION_TABS.find((t) => t.id === section)?.label || section}!`)
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not save section.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAll = async () => {
    if (!content) return
    setSaving(true)
    try {
      const { data } = await api.put(ENDPOINTS.admin.home, {
        hero: content.hero,
        trustStats: content.trustStats,
        itServices: content.itServices,
        howItWorks: content.howItWorks,
        whyChooseNexa: content.whyChooseNexa,
        testimonials: content.testimonials,
        faqs: content.faqs,
      })
      setContent(data.content)
      await refreshSite()
      toast.success('All homepage sections saved!')
    } catch (err) {
      toast.error(err.normalizedMessage || 'Could not save homepage content.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !content) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading homepage CMS...
      </div>
    )
  }

  const list = Array.isArray(content[activeTab]) ? content[activeTab] : []

  return (
    <section className="space-y-6">
      {!embedded && (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Homepage / CMS</h1>
            <p className="text-sm text-slate-600">
              Edit Hero banner, Trust Stats, IT Services, How It Works, Why Choose Nexa,
              Testimonials, and FAQs shown on the public homepage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveSection(activeTab)}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Current Tab'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save All Changes'}
            </button>
          </div>
        </div>
      )}
      {embedded && (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveSection(activeTab)}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Current Tab'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save All Changes'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {SECTION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* HERO TAB */}
      {activeTab === 'hero' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Badge Text</label>
              <input
                type="text"
                value={content.hero?.badge || ''}
                onChange={(e) => updateHeroField('badge', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Headline *</label>
              <input
                type="text"
                value={content.hero?.headline || ''}
                onChange={(e) => updateHeroField('headline', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Subheadline</label>
            <textarea
              rows={3}
              value={content.hero?.subheadline || ''}
              onChange={(e) => updateHeroField('subheadline', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-700">Primary CTA Button</p>
              <input
                type="text"
                placeholder="Label"
                value={content.hero?.primaryCta?.label || ''}
                onChange={(e) => updateHeroCta('primaryCta', 'label', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                placeholder="/internships"
                value={content.hero?.primaryCta?.link || ''}
                onChange={(e) => updateHeroCta('primaryCta', 'link', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-700">Secondary CTA Button</p>
              <input
                type="text"
                placeholder="Label"
                value={content.hero?.secondaryCta?.label || ''}
                onChange={(e) => updateHeroCta('secondaryCta', 'label', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                placeholder="/verify"
                value={content.hero?.secondaryCta?.link || ''}
                onChange={(e) => updateHeroCta('secondaryCta', 'link', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* ARRAY SECTION EDITOR */}
      {activeTab !== 'hero' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700">
              {SECTION_TABS.find((t) => t.id === activeTab)?.label} ({list.length})
            </p>
            <button
              type="button"
              onClick={() => addArrayItem(activeTab)}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              + Add Item
            </button>
          </div>

          {list.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No items in this section yet. Click &quot;+ Add Item&quot; to add one.
            </div>
          ) : (
            <div className="space-y-4">
              {list.map((item, idx) => (
                <div
                  key={`${activeTab}-${idx}`}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <span className="text-xs font-bold text-slate-500">Item #{idx + 1}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {'isActive' in item && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={item.isActive !== false}
                            onChange={(e) =>
                              updateArrayItem(activeTab, idx, 'isActive', e.target.checked)
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                          />
                          Active
                        </label>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveArrayItem(activeTab, idx, -1)}
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === list.length - 1}
                        onClick={() => moveArrayItem(activeTab, idx, 1)}
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeArrayItem(activeTab, idx)}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {activeTab === 'trustStats' && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Value (e.g. 1,500+)"
                        value={item.value || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'value', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Label"
                        value={item.label || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'label', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Sublabel"
                        value={item.sublabel || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'sublabel', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {activeTab === 'itServices' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Service Title"
                        value={item.title || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'title', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Tagline"
                        value={item.tagline || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'tagline', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={item.description || ''}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'description', e.target.value)
                        }
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Deliverables (comma separated)"
                        value={(item.deliverables || []).join(', ')}
                        onChange={(e) =>
                          updateArrayItem(
                            activeTab,
                            idx,
                            'deliverables',
                            e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          )
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Timeline"
                          value={item.timeline || ''}
                          onChange={(e) =>
                            updateArrayItem(activeTab, idx, 'timeline', e.target.value)
                          }
                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Link (/services)"
                          value={item.link || ''}
                          onChange={(e) => updateArrayItem(activeTab, idx, 'link', e.target.value)}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                        <input
                          type="number"
                          placeholder="Order"
                          value={item.order ?? idx + 1}
                          onChange={(e) =>
                            updateArrayItem(activeTab, idx, 'order', Number(e.target.value) || 0)
                          }
                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === 'howItWorks' && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Step (01)"
                        value={item.stepNumber || ''}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'stepNumber', e.target.value)
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Title"
                        value={item.title || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'title', e.target.value)}
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={item.description || ''}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'description', e.target.value)
                        }
                        className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {activeTab === 'whyChooseNexa' && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Title"
                        value={item.title || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'title', e.target.value)}
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <select
                        value={item.icon || 'shield'}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'icon', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="shield">Shield</option>
                        <option value="package">Package</option>
                        <option value="check">Check</option>
                        <option value="wallet">Wallet</option>
                      </select>
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={item.description || ''}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'description', e.target.value)
                        }
                        className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {activeTab === 'testimonials' && (
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input
                        type="text"
                        placeholder="Name"
                        value={item.name || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'name', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Role"
                        value={item.role || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'role', e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="College / Company"
                        value={item.companyOrCollege || ''}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'companyOrCollege', e.target.value)
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min={1}
                        max={5}
                        placeholder="Rating (1-5)"
                        value={item.rating ?? 5}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'rating', Number(e.target.value) || 5)
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={2}
                        placeholder="Testimonial message"
                        value={item.message || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'message', e.target.value)}
                        className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {activeTab === 'faqs' && (
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input
                        type="text"
                        placeholder="Question"
                        value={item.question || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'question', e.target.value)}
                        className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Order"
                        value={item.order ?? idx + 1}
                        onChange={(e) =>
                          updateArrayItem(activeTab, idx, 'order', Number(e.target.value) || 0)
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={2}
                        placeholder="Answer"
                        value={item.answer || ''}
                        onChange={(e) => updateArrayItem(activeTab, idx, 'answer', e.target.value)}
                        className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminHomePage
