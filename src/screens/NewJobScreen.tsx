import { useState, type CSSProperties } from 'react'
import { useCategories } from '../lib/categories'
import { categoryLabel } from '../data'
import { CITIES, cityName } from '../lib/cities'
import { createJob, jobErrorMessage } from '../lib/jobs'
import { useI18n } from '../i18n'
import { useToast } from '../toast'
import { Select } from '../Controls'
import MoneyInput from '../MoneyInput'
import { ArrowLeft, Loader2 } from '../icons'

const labelStyle: CSSProperties = { display: 'block', margin: '0 0 6px', fontSize: 13, fontWeight: 700 }
const inputStyle: CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: 'rgba(var(--fg-rgb),0.05)', border: '1px solid rgba(var(--fg-rgb),0.1)',
  borderRadius: 12, padding: '12px 14px', color: 'var(--ink)', fontSize: 14, fontFamily: 'Outfit, Onest, sans-serif', outline: 'none',
}
const hintStyle: CSSProperties = { margin: '6px 0 0', fontSize: 12, lineHeight: 1.5, color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))' }

/** Local calendar day as YYYY-MM-DD (toISOString would give yesterday during the night here). */
function dayKey(offset: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** The client describes a task once; every matching specialist hears about it. */
export default function NewJobScreen({ initialCategory, initialCity, onBack, onCreated }: {
  initialCategory?: string
  initialCity?: string
  onBack: () => void
  onCreated: () => void
}) {
  const categories = useCategories().filter(c => c.active)
  const { t } = useI18n()
  const { notify } = useToast()
  const [category, setCategory] = useState(initialCategory ?? '')
  const [city, setCity] = useState(initialCity ?? '')
  const [description, setDescription] = useState('')
  const [budget, setBudget] = useState<number | null>(null)
  const [date, setDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!category || !city) return setError(t('jobs.needCategoryCity'))
    if (description.trim().length < 10) return setError(t('jobs.needDescription'))
    if (budget !== null && budget < 1000) return setError(t('jobs.needBudget'))
    setError(null)
    setBusy(true)
    try {
      const notified = await createJob({ categoryKey: category, city, description: description.trim(), budget, neededOn: date || null })
      notify(notified > 0 ? t('jobs.created', { n: notified }) : t('jobs.createdNobody'), 'success')
      onCreated()
    } catch (err) {
      console.error('Failed to create job', err)
      setError(jobErrorMessage(err))
      setBusy(false)
    }
  }

  const choose = { value: '', label: t('jobs.choose') }

  return (
    <div className="fade-in" style={{ minHeight: '100%', paddingBottom: 120 }}>
      <div className="screen-header" style={{ padding: '52px 20px 16px', display: 'flex', alignItems: 'center', gap: 14, background: 'linear-gradient(180deg, var(--bg-header) 0%, transparent 100%)' }}>
        <button
          onClick={onBack}
          aria-label={t('common.back')}
          style={{ background: 'rgba(var(--fg-rgb),0.08)', border: 'none', borderRadius: '50%', width: 40, height: 40, color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
        >
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{t('jobs.newTitle')}</h1>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))' }}>{t('jobs.newSubtitle')}</p>
        </div>
      </div>

      <form onSubmit={submit} style={{ maxWidth: 640, padding: '4px 20px 0', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <span style={labelStyle}>{t('jobs.who')}</span>
          <Select
            value={category}
            onChange={setCategory}
            ariaLabel={t('jobs.who')}
            options={[...(category ? [] : [choose]), ...categories.map(c => ({ value: c.key, label: categoryLabel(c.key) }))]}
          />
        </div>
        <div>
          <span style={labelStyle}>{t('jobs.where')}</span>
          <Select
            value={city}
            onChange={setCity}
            ariaLabel={t('jobs.where')}
            options={[...(city ? [] : [choose]), ...CITIES.map(c => ({ value: c.key, label: c.key === 'online' ? t('jobs.anyCity') : cityName(c.key) }))]}
          />
        </div>
        <div>
          <label htmlFor="job-text" style={labelStyle}>{t('jobs.what')}</label>
          <textarea
            id="job-text"
            value={description}
            onChange={e => setDescription(e.target.value)}
            maxLength={1000}
            rows={5}
            placeholder={t('jobs.whatPlaceholder')}
            style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
          />
          <p style={hintStyle}>{t('jobs.privacyHint')}</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          <div>
            <label htmlFor="job-budget" style={labelStyle}>{t('jobs.budget')}</label>
            <MoneyInput id="job-budget" value={budget} onChange={setBudget} placeholder={t('jobs.negotiable')} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="job-date" style={labelStyle}>{t('jobs.when')}</label>
            <input id="job-date" type="date" value={date} min={dayKey(0)} max={dayKey(365)} onChange={e => setDate(e.target.value)} style={{ ...inputStyle, minHeight: 44 }} />
          </div>
        </div>

        {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#ff4d6d' }}>{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="tiffany-glow"
          style={{ padding: '15px 0', borderRadius: 16, border: 'none', background: '#0ABAB5', color: '#080808', fontSize: 16, fontWeight: 800, opacity: busy ? 0.7 : 1, display: 'flex', justifyContent: 'center' }}
        >
          {busy ? <Loader2 className="spin" size={20} strokeWidth={2.2} /> : t('jobs.submit')}
        </button>
      </form>
    </div>
  )
}
