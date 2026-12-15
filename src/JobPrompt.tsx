import type { Screen } from './types'
import { useI18n } from './i18n'
import { PenSquare } from './icons'

/** "Describe the task and get offers": leads to the new-job form, with the filters filled in. */
export default function JobPrompt({ category, city, onNavigate }: { category?: string; city?: string; onNavigate: (screen: Screen) => void }) {
  const { t } = useI18n()
  return (
    <div className="glass" style={{ borderRadius: 20, padding: 18, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 14, border: '1px solid rgba(10,186,181,0.25)' }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(10,186,181,0.15)' }}>
        <PenSquare size={20} color="var(--accent-text)" strokeWidth={1.9} />
      </div>
      <div style={{ flex: '1 1 200px' }}>
        <p style={{ margin: '0 0 3px', fontSize: 15.5, fontWeight: 800 }}>{t('jobs.promptTitle')}</p>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'rgba(var(--fg-rgb),calc(0.6 * var(--tb)))' }}>{t('jobs.promptText')}</p>
      </div>
      <button
        onClick={() => onNavigate({ name: 'newJob', category, city })}
        className="tiffany-glow"
        style={{ padding: '11px 20px', borderRadius: 12, border: 'none', background: '#0ABAB5', color: '#080808', fontSize: 14, fontWeight: 800 }}
      >
        {t('jobs.post')}
      </button>
    </div>
  )
}
