import { Building2 } from 'lucide-react'
import { useI18n } from './i18n'

/** Small "Agency" pill shown next to a listing's name when it is a studio or agency, not one person. */
export default function AgencyBadge({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const { t } = useI18n()
  const md = size === 'md'
  return (
    <span
      title={t('account.agency')}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0,
        padding: md ? '3px 9px' : '2px 7px', borderRadius: 999,
        fontSize: md ? 11.5 : 10, fontWeight: 700, lineHeight: 1.3, letterSpacing: '0.02em',
        background: 'rgba(132,77,230,0.14)', color: '#7a4fd6', border: '1px solid rgba(132,77,230,0.25)',
        verticalAlign: 'middle',
      }}
    >
      <Building2 size={md ? 12 : 10} strokeWidth={2.4} />
      {t('account.agency')}
    </span>
  )
}
