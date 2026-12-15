import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import type { Screen } from '../types'
import { useAuth } from '../auth'
import { useAppStore } from '../store'
import { useSpecialists } from '../specialistsData'
import { useI18n, formatDate, formatNumber } from '../i18n'
import { useToast } from '../toast'
import { useConfirm } from '../confirm'
import { categoryLabel } from '../data'
import { cityName } from '../lib/cities'
import { subscribeToTables } from '../lib/realtime'
import { closeJob, fetchJobFeed, fetchMyJobs, jobErrorMessage, respondToJob, type FeedJob, type Job, type JobResponse } from '../lib/jobs'
import Segmented from '../Segmented'
import Sheet from '../Sheet'
import MoneyInput from '../MoneyInput'
import { Select } from '../Controls'
import { ArrowLeft, Briefcase, Calendar, CheckCircle2, Loader2, MapPin, Star, Wallet } from '../icons'

const muted = 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))'
const primary: CSSProperties = { padding: '9px 16px', borderRadius: 20, border: 'none', background: '#0ABAB5', color: '#080808', fontSize: 13, fontWeight: 800 }
const secondary: CSSProperties = { ...primary, background: 'rgba(var(--fg-rgb),0.08)', color: 'var(--ink)', fontWeight: 700 }
const fieldLabel: CSSProperties = { display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 700 }
const fieldStyle: CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: 'rgba(var(--fg-rgb),0.05)', border: '1px solid rgba(var(--fg-rgb),0.1)',
  borderRadius: 12, padding: '12px 14px', color: 'var(--ink)', fontSize: 14, fontFamily: 'Outfit, Onest, sans-serif', outline: 'none',
}

/** City, date and budget of a job, the same for clients, specialists and the team. */
export function JobFacts({ job }: { job: Job }) {
  const { t } = useI18n()
  const item: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5 }
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12.5, color: muted }}>
      <span style={item}><MapPin size={13} strokeWidth={2} />{job.city === 'online' ? t('jobs.anyCity') : cityName(job.city)}</span>
      {job.neededOn && <span style={item}><Calendar size={13} strokeWidth={2} />{formatDate(job.neededOn)}</span>}
      <span style={item}><Wallet size={13} strokeWidth={2} />{job.budget ? `${formatNumber(job.budget)} ${t('common.uzs')}` : t('jobs.negotiable')}</span>
    </div>
  )
}

function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 24px' }}>
      <Briefcase size={42} color="rgba(var(--fg-rgb),calc(0.25 * var(--tb)))" strokeWidth={1.5} style={{ marginBottom: 12 }} />
      <p style={{ margin: '0 auto 18px', maxWidth: 360, fontSize: 14, lineHeight: 1.6, color: muted }}>{text}</p>
      {action && <button onClick={onAction} className="tiffany-glow" style={{ ...primary, padding: '12px 22px', fontSize: 14 }}>{action}</button>}
    </div>
  )
}

function Spinner() {
  return <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Loader2 className="spin" size={26} color="var(--accent-text)" strokeWidth={2} /></div>
}

/** The client's own jobs with the responses to each. */
function MyJobs({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const { notify } = useToast()
  const confirm = useConfirm()
  const { startConversation } = useAppStore()
  const { specialists } = useSpecialists()
  const [data, setData] = useState<{ jobs: Job[]; responses: JobResponse[] } | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const userId = user?.id
  const load = useCallback(() => {
    if (!userId) return
    fetchMyJobs(userId)
      .then(d => { setData(d); setFailed(false) })
      .catch(err => { console.error('Failed to load jobs', err); setFailed(true) })
  }, [userId])
  // A new response arrives together with a notification.
  useEffect(() => {
    load()
    return subscribeToTables(['notifications'], load)
  }, [load])

  async function close(job: Job) {
    const ok = await confirm({ title: t('jobs.closeTitle'), message: t('jobs.closeText'), confirmLabel: t('jobs.close') })
    if (!ok) return
    setBusy(job.id)
    try {
      await closeJob(job.id)
      load()
    } catch (err) {
      console.error('Failed to close job', err)
      notify(jobErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function write(r: JobResponse) {
    setBusy(r.id)
    const conversationId = await startConversation(r.specialistId)
    setBusy(null)
    if (conversationId) onNavigate({ name: 'chat', conversationId })
  }

  if (!data) return failed ? <Empty text={t('jobs.errLoad')} action={t('jobs.retry')} onAction={load} /> : <Spinner />
  if (data.jobs.length === 0) return <Empty text={t('jobs.emptyMine')} action={t('jobs.post')} onAction={() => onNavigate({ name: 'newJob' })} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {data.jobs.map(job => {
        // A listing hidden since it responded can't be opened, so its response isn't shown either.
        const responses = data.responses.flatMap(r => {
          const sp = r.jobId === job.id ? specialists.find(s => s.id === r.specialistId) : undefined
          return sp ? [{ r, sp }] : []
        })
        return (
          <article key={job.id} className="glass" style={{ borderRadius: 20, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{categoryLabel(job.categoryKey)}</h2>
              <span style={{ flexShrink: 0, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: job.open ? 'rgba(10,186,181,0.12)' : 'rgba(var(--fg-rgb),0.07)', color: job.open ? 'var(--accent-text)' : muted }}>
                {t(job.open ? 'jobs.open' : 'jobs.closed')}
              </span>
            </div>
            <JobFacts job={job} />
            <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{job.description}</p>

            <h3 style={{ margin: '16px 0 8px', fontSize: 13, fontWeight: 700 }}>{t('jobs.responses', { n: responses.length })}</h3>
            {responses.length === 0 && job.open && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: muted }}>{t('jobs.waiting')}</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {responses.map(({ r, sp }) => (
                <div key={r.id} style={{ borderRadius: 16, padding: 14, background: 'rgba(var(--fg-rgb),0.04)', border: '1px solid rgba(var(--fg-rgb),0.07)' }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <img src={sp.avatar} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, background: 'var(--surface)' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700, overflowWrap: 'anywhere' }}>{sp.name}</p>
                      <p style={{ margin: '2px 0 0', fontSize: 12, color: muted, display: 'flex', alignItems: 'center', gap: 4 }}>
                        {sp.reviews > 0
                          ? <><Star size={12} color="#FFD700" fill="#FFD700" strokeWidth={0} />{sp.rating} · {t('search.reviewsCount', { n: sp.reviews })}</>
                          : t('common.new')}
                      </p>
                    </div>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--accent-text)', textAlign: 'right', flexShrink: 0 }}>
                      {r.price ? `${formatNumber(r.price)} ${t('common.uzs')}` : t('jobs.negotiable')}
                    </p>
                  </div>
                  <p style={{ margin: '10px 0 12px', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{r.message}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button disabled={busy === r.id} onClick={() => write(r)} style={{ ...primary, opacity: busy === r.id ? 0.6 : 1 }}>{t('jobs.write')}</button>
                    <button onClick={() => onNavigate({ name: 'specialist', id: sp.id })} style={secondary}>{t('jobs.viewListing')}</button>
                  </div>
                </div>
              ))}
            </div>

            {job.open && (
              <button disabled={busy === job.id} onClick={() => close(job)} style={{ ...secondary, marginTop: 14, opacity: busy === job.id ? 0.6 : 1 }}>{t('jobs.close')}</button>
            )}
          </article>
        )
      })}
    </div>
  )
}

/** Open jobs that fit the specialist's listings. */
function JobFeed() {
  const { t } = useI18n()
  const [jobs, setJobs] = useState<FeedJob[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [answering, setAnswering] = useState<FeedJob | null>(null)

  const load = useCallback(() => {
    fetchJobFeed()
      .then(d => { setJobs(d); setFailed(false) })
      .catch(err => { console.error('Failed to load job feed', err); setFailed(true) })
  }, [])
  useEffect(() => {
    load()
    return subscribeToTables(['notifications'], load)
  }, [load])

  if (!jobs) return failed ? <Empty text={t('jobs.errLoad')} action={t('jobs.retry')} onAction={load} /> : <Spinner />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {jobs.length === 0 && <Empty text={t('jobs.emptyFeed')} />}
      {jobs.map(job => (
        <article key={job.id} className="glass" style={{ borderRadius: 20, padding: 16 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 800 }}>{categoryLabel(job.categoryKey)}</h2>
          <JobFacts job={job} />
          <p style={{ margin: '10px 0', fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{job.description}</p>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: muted }}>
            {[job.clientName, formatDate(job.createdAt), t('jobs.responses', { n: job.responses })].filter(Boolean).join(' · ')}
          </p>
          {job.myResponse ? (
            <div style={{ borderRadius: 14, padding: '10px 12px', background: 'rgba(10,186,181,0.1)' }}>
              <p style={{ margin: '0 0 4px', fontSize: 12.5, fontWeight: 700, color: 'var(--accent-text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} strokeWidth={2.2} />{t('jobs.responded')}{job.myResponse.price ? ` · ${formatNumber(job.myResponse.price)} ${t('common.uzs')}` : ''}
              </p>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{job.myResponse.message}</p>
            </div>
          ) : (
            <button onClick={() => setAnswering(job)} className="tiffany-glow" style={{ ...primary, padding: '11px 22px', fontSize: 14 }}>{t('jobs.respond')}</button>
          )}
        </article>
      ))}
      {answering && <RespondSheet job={answering} onClose={() => setAnswering(null)} onSent={() => { setAnswering(null); load() }} />}
    </div>
  )
}

function RespondSheet({ job, onClose, onSent }: { job: FeedJob; onClose: () => void; onSent: () => void }) {
  const { t } = useI18n()
  const { notify } = useToast()
  const { specialists } = useSpecialists()
  const [listing, setListing] = useState(job.listingIds[0])
  const [message, setMessage] = useState('')
  const [price, setPrice] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (message.trim().length < 5) return setError(t('jobs.needMessage'))
    if (price !== null && price < 1000) return setError(t('jobs.needBudget'))
    setError(null)
    setBusy(true)
    try {
      await respondToJob(job.id, listing, message.trim(), price)
      notify(t('jobs.sent'), 'success')
      onSent()
    } catch (err) {
      console.error('Failed to respond', err)
      setError(jobErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={t('jobs.respondTitle')} onClose={onClose}>
      <form onSubmit={send} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {job.listingIds.length > 1 && (
          <div>
            <span style={fieldLabel}>{t('jobs.fromListing')}</span>
            <Select
              value={listing}
              onChange={setListing}
              ariaLabel={t('jobs.fromListing')}
              options={job.listingIds.map(id => {
                const sp = specialists.find(s => s.id === id)
                return { value: id, label: sp ? `${sp.name} · ${categoryLabel(sp.categoryKey)}` : id }
              })}
            />
          </div>
        )}
        <div>
          <label htmlFor="respond-text" style={fieldLabel}>{t('jobs.message')}</label>
          <textarea id="respond-text" value={message} onChange={e => setMessage(e.target.value)} maxLength={1000} rows={4} placeholder={t('jobs.messagePlaceholder')} style={{ ...fieldStyle, resize: 'vertical', lineHeight: 1.5 }} />
        </div>
        <div>
          <label htmlFor="respond-price" style={fieldLabel}>{t('jobs.yourPrice')}</label>
          <MoneyInput id="respond-price" value={price} onChange={setPrice} placeholder={t('jobs.negotiable')} style={fieldStyle} />
        </div>
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: muted }}>{t('jobs.respondHint')}</p>
        {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#ff4d6d' }}>{error}</p>}
        <button type="submit" disabled={busy} className="tiffany-glow" style={{ ...primary, padding: '14px 0', borderRadius: 14, fontSize: 15, opacity: busy ? 0.7 : 1 }}>{t('jobs.send')}</button>
      </form>
    </Sheet>
  )
}

export default function JobsScreen({ view, onNavigate, onBack }: { view?: 'mine' | 'feed'; onNavigate: (screen: Screen) => void; onBack: () => void }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const { specialists } = useSpecialists()
  const isSpecialist = specialists.some(s => !!s.ownerId && s.ownerId === user?.id && s.approved)
  const [tab, setTab] = useState<'mine' | 'feed'>(view ?? 'mine')
  useEffect(() => setTab(view ?? 'mine'), [view])
  const shown = isSpecialist ? tab : 'mine'

  return (
    <div style={{ minHeight: '100%', paddingBottom: 110 }}>
      <div className="screen-header" style={{ padding: '52px 20px 16px', background: 'linear-gradient(180deg, var(--bg-header) 0%, transparent 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            onClick={onBack}
            aria-label={t('common.back')}
            style={{ background: 'rgba(var(--fg-rgb),0.08)', border: 'none', borderRadius: '50%', width: 40, height: 40, color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
          >
            <ArrowLeft size={18} strokeWidth={2} />
          </button>
          <h1 style={{ margin: 0, flex: 1, fontSize: 24, fontWeight: 800 }}>{t('jobs.title')}</h1>
          <button onClick={() => onNavigate({ name: 'newJob' })} style={primary}>+ {t('jobs.add')}</button>
        </div>
        {isSpecialist && (
          <Segmented<'mine' | 'feed'>
            value={tab}
            onChange={setTab}
            style={{ marginTop: 16 }}
            options={[{ value: 'mine', label: t('jobs.mine') }, { value: 'feed', label: t('jobs.forMe') }]}
          />
        )}
      </div>
      <div style={{ padding: '0 20px' }}>
        {shown === 'mine' ? <MyJobs onNavigate={onNavigate} /> : <JobFeed />}
      </div>
    </div>
  )
}
