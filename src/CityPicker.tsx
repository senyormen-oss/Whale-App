import { CITIES, MAX_CITIES, cityName } from './lib/cities'

/** Chips to choose up to MAX_CITIES cities. The first chosen one is the listing's main city. */
export default function CityPicker({ value, onChange }: { value: string[]; onChange: (keys: string[]) => void }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {CITIES.map(c => {
        const on = value.includes(c.key)
        const full = !on && value.length >= MAX_CITIES
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={on}
            disabled={full}
            onClick={() => onChange(on ? value.filter(k => k !== c.key) : [...value, c.key])}
            style={{
              padding: '7px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: full ? 'default' : 'pointer',
              border: on ? '1px solid #0ABAB5' : '1px solid rgba(var(--fg-rgb),0.12)',
              background: on ? 'rgba(10,186,181,0.15)' : 'transparent',
              color: on ? 'var(--accent-text)' : 'var(--ink)', opacity: full ? 0.4 : 1,
            }}
          >
            {on ? '✓ ' : ''}{cityName(c.key)}
          </button>
        )
      })}
    </div>
  )
}
