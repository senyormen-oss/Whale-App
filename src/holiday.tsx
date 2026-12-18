import { useState, type CSSProperties } from 'react'

// New Year look. It switches itself on from 15 December to 10 January and off again, every year;
// nothing has to be edited or published for that. Styles are in index.css ("New Year").

/** The year being celebrated ("2027"), or null outside the season. */
export function holidayYear(now = new Date()): number | null {
  const month = now.getMonth()
  const day = now.getDate()
  if (month === 11 && day >= 15) return now.getFullYear() + 1
  if (month === 0 && day <= 10) return now.getFullYear()
  return null
}

/** String of lights along the top of the home screen. */
export function Garland() {
  return (
    <div className="garland" aria-hidden>
      <div className="garland-wire" />
      <div className="garland-glow garland-a" />
      <div className="garland-glow garland-b" />
    </div>
  )
}

/** Light snowfall inside the nearest positioned parent. Numbers are fixed so it looks the same on every render. */
export function Snow({ count = 18 }: { count?: number }) {
  return (
    <div className="snow" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const size = 3 + ((i * 7) % 4)
        const duration = 8 + ((i * 5) % 7)
        return (
          <i
            key={i}
            style={{
              left: `${(i * 61.8) % 100}%`, width: size, height: size, opacity: 0.45 + ((i * 3) % 5) / 10,
              animationDuration: `${duration}s`, animationDelay: `${-((i * 3.7) % duration)}s`, '--drift': `${((i * 13) % 40) - 20}px`,
            } as CSSProperties}
          />
        )
      })}
    </div>
  )
}

/** The Whale name with a Santa hat on the W in season. Point at it and the hat straightens itself. */
export function Wordmark() {
  const [fixing, setFixing] = useState(false)
  return (
    <span style={{ position: 'relative', display: 'inline-block' }} onPointerEnter={() => setFixing(true)}>
      {holidayYear() !== null && (
        <svg aria-hidden className={fixing ? 'santa-hat fixing' : 'santa-hat'} viewBox="0 0 64 50" onAnimationEnd={e => { if (e.target === e.currentTarget) setFixing(false) }}>
          <path d="M8 37C10 20 21 5 36 4c11-.6 18 8 20 22-5-5-9-6-13-4 2 5 3 10 3 15Z" fill="#E02F35" stroke="#8E1219" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M36 4c11-.6 18 8 20 22-5-5-9-6-13-4-1-7-4-13-7-18Z" fill="#B91C24" />
          <path d="M17 34c1-9 6-17 13-22M28 35c0-7 2-12 5-17M43 22c-2-5-5-9-8-11" fill="none" stroke="#8E1219" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M6 36c-4 1-5 8-1 10 2 2 5 1 7 1 3 1 5 1 8 0 3 1 6 1 8 0 3 1 6 1 8 0 3 1 6 1 8 0 5 1 8-2 7-6 0-4-3-6-7-5-3-2-6-1-8 0-3-2-6-2-8 0-3-2-6-1-8 0-3-1-6-1-8 0-2-1-4-1-6 0Z" fill="#fff" stroke="#9DB4B2" strokeWidth="1.5" strokeLinejoin="round" />
          <g className="santa-pompom">
            <circle cx="56" cy="29" r="6.2" fill="#fff" stroke="#9DB4B2" strokeWidth="1.5" />
            <path d="M53 27.5c1-1.5 2.5-2 4-1.5M54 32c1.5.8 3 .6 4-.4" fill="none" stroke="#C5D5D3" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </svg>
      )}
      Whale
    </span>
  )
}

type Point = [number, number]

/** Repeatable "random" numbers, so the branches look the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

/** Fir branches drawn needle by needle: each is a curve with needles on both sides, shorter towards the tip. */
function drawFir() {
  const random = seeded(2027)
  const shades = ['', '', '']
  let wood = ''
  const branch = ([x0, y0]: Point, [cx, cy]: Point, [x1, y1]: Point, length: number, twigs: number) => {
    wood += `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`
    const at = (k: number): Point => [(1 - k) ** 2 * x0 + 2 * (1 - k) * k * cx + k * k * x1, (1 - k) ** 2 * y0 + 2 * (1 - k) * k * cy + k * k * y1]
    const span = Math.hypot(x1 - x0, y1 - y0)
    for (let i = 0; i < span * 1.5; i++) {
      const k = i / (span * 1.5)
      const [x, y] = at(k)
      const [nx, ny] = at(Math.min(1, k + 0.02))
      const along = Math.atan2(ny - y || y1 - cy, nx - x || x1 - cx)
      const side = i % 2 ? 1 : -1
      const angle = along + side * (0.45 + random() * 0.5)
      const size = length * (1 - k * 0.45) * (0.75 + random() * 0.4)
      shades[Math.floor(random() * 3)] += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(angle) * size).toFixed(1)} ${(Math.sin(angle) * size).toFixed(1)}`
    }
    for (let i = 1; i <= twigs; i++) {
      const k = 0.2 + (i / (twigs + 1)) * 0.65
      const from = at(k)
      const angle = Math.atan2(y1 - y0, x1 - x0) + (i % 2 ? 1 : -1) * 0.6
      const reach = span * (0.42 - k * 0.2)
      const to: Point = [from[0] + Math.cos(angle) * reach, from[1] + Math.sin(angle) * reach]
      branch(from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 3], to, length * 0.8, 0)
    }
  }
  branch([215, 176], [130, 168], [26, 142], 15, 4)
  branch([215, 172], [150, 130], [62, 84], 15, 4)
  branch([212, 168], [178, 100], [124, 38], 15, 4)
  branch([214, 164], [206, 90], [184, 22], 14, 3)
  return { shades, wood }
}
const FIR = drawFir()

function Bauble({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  return (
    <g>
      <ellipse cx={x + 2} cy={y + 4} rx={r} ry={r} fill="rgba(0,20,20,0.35)" />
      <path d={`M${x} ${y - r - 3}q-3-5 0-7t3 3`} fill="none" stroke="#E9D3A1" strokeWidth="0.9" />
      <rect x={x - r * 0.2} y={y - r - 3.5} width={r * 0.4} height="4.5" rx="1" fill="#D9BE82" />
      <circle cx={x} cy={y} r={r} fill={`url(#${fill})`} />
      <ellipse cx={x - r * 0.36} cy={y - r * 0.42} rx={r * 0.24} ry={r * 0.14} transform={`rotate(-38 ${x - r * 0.36} ${y - r * 0.42})`} fill="rgba(255,255,255,0.55)" />
    </g>
  )
}

/** Fir branches with satin baubles in the corner of the promo banner. */
export function BannerFir() {
  const satin: [string, string, string, string][] = [
    ['fir-gold', '#FBEBC3', '#D8B36A', '#86622A'],
    ['fir-pearl', '#FFFFFF', '#DDE9E7', '#86A5A2'],
    ['fir-wine', '#D9686F', '#97212F', '#47091A'],
  ]
  return (
    <svg className="banner-fir" aria-hidden viewBox="0 0 200 160">
      <defs>
        {satin.map(([id, light, mid, dark]) => (
          <radialGradient key={id} id={id} cx="36%" cy="30%" r="78%">
            <stop offset="0" stopColor={light} /><stop offset="0.48" stopColor={mid} /><stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
      </defs>
      <path d={FIR.wood} fill="none" stroke="#3A2F22" strokeWidth="1.8" strokeLinecap="round" />
      {['#06332F', '#0F5148', '#2C7A66'].map((color, i) => <path key={color} d={FIR.shades[i]} fill="none" stroke={color} strokeWidth="1.15" strokeLinecap="round" />)}
      <Bauble x={172} y={92} r={14} fill="fir-wine" />
      <Bauble x={110} y={134} r={13} fill="fir-pearl" />
      <Bauble x={150} y={126} r={20} fill="fir-gold" />
    </svg>
  )
}
