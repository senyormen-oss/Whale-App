import type { CSSProperties } from 'react'
import { formatNumber, useI18n } from './i18n'

/** Amount in so'm, grouped as the person types: "3 000 000". */
export default function MoneyInput({ value, onChange, placeholder, style, id }: {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  style?: CSSProperties
  id?: string
}) {
  const { t } = useI18n()
  return (
    <div style={{ position: 'relative' }}>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value === null ? '' : formatNumber(value)}
        onChange={e => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 9)
          onChange(digits ? Number(digits) : null)
        }}
        placeholder={placeholder}
        style={{ ...style, paddingRight: 56 }}
      />
      <span aria-hidden style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 13, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))' }}>{t('common.uzs')}</span>
    </div>
  )
}
