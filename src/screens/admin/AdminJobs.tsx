import { useCallback, useEffect, useState } from 'react'
import { useI18n, formatDate } from '../../i18n'
import { useToast } from '../../toast'
import { useConfirm } from '../../confirm'
import { categoryLabel } from '../../data'
import { closeJob, fetchAllJobs, jobErrorMessage, type Job } from '../../lib/jobs'
import { JobFacts } from '../JobsScreen'
import { smallBtn } from './AdminRequests'
import { Loader2 } from '../../icons'

const muted = 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))'

/** Every job clients have posted; the team can close spam. */
export default function AdminJobs() {
  const { t } = useI18n()
  const { notify } = useToast()
  const confirm = useConfirm()
  const [jobs, setJobs] = useState<(Job & { responses: number })[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    fetchAllJobs()
      .then(list => { setJobs(list); setFailed(false) })
      .catch(err => { console.error('Failed to load jobs', err); setFailed(true) })
  }, [])
  useEffect(load, [load])

  async function close(job: Job) {
    const ok = await confirm({ title: t('jobs.closeTitle'), message: t('jobs.closeText'), confirmLabel: t('jobs.close'), danger: true })
    if (!ok) return
    setBusy(job.id)
    try {
      await closeJob(job.id)
      notify(t('admin.updated'), 'success')
      load()
    } catch (err) {
      console.error('Failed to close job', err)
      notify(jobErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (failed && !jobs) return <p style={{ margin: 0, fontSize: 13, color: muted }}>{t('jobs.errLoad')}</p>
  if (!jobs) return <Loader2 className="spin" size={20} color="var(--accent-text)" strokeWidth={2} />
  if (jobs.length === 0) return <p style={{ margin: 0, fontSize: 13, color: muted }}>{t('jobs.adminEmpty')}</p>

  return (
    <div className="card-grid" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {jobs.map(job => (
        <div key={job.id} className="glass" style={{ borderRadius: 16, padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>{categoryLabel(job.categoryKey)}</p>
            <span style={{ fontSize: 11, fontWeight: 800, flexShrink: 0, color: job.open ? 'var(--accent-text)' : muted }}>{t(job.open ? 'jobs.open' : 'jobs.closed')}</span>
          </div>
          <JobFacts job={job} />
          <p style={{ margin: '8px 0', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{job.description}</p>
          <p style={{ margin: 0, fontSize: 11.5, color: muted }}>{formatDate(job.createdAt)} · {t('jobs.responses', { n: job.responses })}</p>
          {job.open && (
            <button disabled={busy === job.id} onClick={() => close(job)} style={{ ...smallBtn, marginTop: 10, background: 'rgba(255,77,109,0.12)', color: '#ff4d6d' }}>{t('jobs.close')}</button>
          )}
        </div>
      ))}
    </div>
  )
}
