import { useState, useMemo, useEffect, useRef } from 'react'
import { categoryLabel } from '../data'
import { useCategories, categoryIcon } from '../lib/categories'
import type { Screen, CategoryKey } from '../types'
import { useSpecialists } from '../specialistsData'
import { useI18n, formatNumber } from '../i18n'
import { CITIES, cityIn, cityKeysOf, cityName, citiesLabel, citySearchText } from '../lib/cities'
import { pathFor } from '../lib/routes'
import AgencyBadge from '../AgencyBadge'
import JobPrompt from '../JobPrompt'
import { Search, BadgeCheck, Star, SlidersHorizontal, SearchX, MapPin, Sparkles } from '../icons'

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'k', ғ: 'g', ҳ: 'h',
}

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, ch => CYR[ch] ?? ch)
    .replace(/[`'’ʻʼ‘]/g, '')
    .replace(/q/g, 'k')
    .replace(/x/g, 'h')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

interface Props {
  initialCategory?: CategoryKey
  initialCity?: string
  initialQuery?: string
  onNavigate: (screen: Screen) => void
  onFiltersChange?: (category: CategoryKey | null, city: string | null) => void
}

function StarRating({ rating }: { rating: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <Star size={12} color="#FFD700" fill="#FFD700" strokeWidth={0} />
      <span style={{ color: 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))', fontSize: 12 }}>{rating}</span>
    </span>
  )
}

export default function SearchScreen({ initialCategory, initialCity, initialQuery, onNavigate, onFiltersChange }: Props) {
  const CATEGORIES = useCategories().filter(c => c.active)
  const { t, lang } = useI18n()
  const [query, setQuery] = useState(initialQuery ?? '')
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(initialCategory ?? null)
  const [cityFilter, setCityFilter] = useState<string | null>(initialCity ?? null)
  // Back/Forward or a link to another category or city while this screen is already open.
  useEffect(() => {
    setActiveCategory(initialCategory ?? null)
    setCityFilter(initialCity ?? null)
  }, [initialCategory, initialCity])
  // Keep the address in step with the filters ("/fotograf-tashkent"), so it can be shared and indexed.
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    onFiltersChange?.(activeCategory, cityFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, cityFilter])
  const [sortBy, setSortBy] = useState<'rating' | 'price_low' | 'price_high' | 'projects'>('rating')
  const [showFilters, setShowFilters] = useState(false)
  const [typeFilter, setTypeFilter] = useState<'person' | 'agency' | null>(null)
  const { catalog: specialists } = useSpecialists()

  const results = useMemo(() => {
    let list = [...specialists]
    if (activeCategory) list = list.filter(s => s.categoryKey === activeCategory || s.extraCategories.includes(activeCategory))
    if (cityFilter) list = list.filter(s => cityKeysOf(s).includes(cityFilter))
    if (typeFilter) list = list.filter(s => s.accountType === typeFilter)
    if (query.trim()) {
      // Compare in one Latin spelling so "Самарканд", "Samarqand" and
      // "Samarkand" all match each other.
      const words = normalizeSearch(query).split(' ').filter(Boolean)
      list = list.filter(s => {
        const haystack = normalizeSearch([s.name, s.category, categoryLabel(s.categoryKey), ...s.extraCategories.map(categoryLabel), citySearchText(s), s.bio, ...s.tags].join(' '))
        return words.every(w => haystack.includes(w))
      })
    }
    switch (sortBy) {
      case 'rating':     return list.sort((a, b) => b.rating - a.rating)
      case 'price_low':  return list.sort((a, b) => a.price - b.price)
      case 'price_high': return list.sort((a, b) => b.price - a.price)
      case 'projects':   return list.sort((a, b) => b.projects - a.projects)
    }
  }, [specialists, query, activeCategory, cityFilter, typeFilter, sortBy, lang])

  // Cities that have someone in the chosen category: shown as links under the categories.
  const categoryCities = useMemo(() => {
    if (!activeCategory) return []
    const keys = new Set(specialists
      .filter(s => s.categoryKey === activeCategory || s.extraCategories.includes(activeCategory))
      .flatMap(cityKeysOf))
    if (cityFilter) keys.add(cityFilter)
    return CITIES.filter(c => keys.has(c.key)).map(c => c.key)
  }, [specialists, activeCategory, cityFilter])

  const heading = cityFilter
    ? `${activeCategory ? categoryLabel(activeCategory) : t('search.specialists')} ${cityIn(cityFilter)}`
    : t('search.title')

  return (
    <div style={{ minHeight: '100%', paddingBottom: 100 }}>

      {/* Header */}
      <div className="screen-header" style={{ padding: '56px 20px 16px', background: 'linear-gradient(180deg, var(--bg-header) 0%, transparent 100%)' }}>
        <h1 style={{ margin: '0 0 16px', fontSize: 24, fontWeight: 800 }}>{heading}</h1>
        <div className="glass" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', borderRadius: 16 }}>
          <Search size={16} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={1.8} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            style={{
              flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
              color: 'var(--ink)', fontSize: 15, fontFamily: 'Outfit, Onest, sans-serif',
            }}
          />
          <button
            onClick={() => setShowFilters(f => !f)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: showFilters ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.1)',
              border: 'none', borderRadius: 8, padding: '5px 12px',
              color: showFilters ? '#080808' : 'var(--ink)', fontSize: 12, fontWeight: 600,
              fontFamily: 'Outfit, Onest, sans-serif',
            }}
          >
            <SlidersHorizontal size={13} strokeWidth={2} />
            {t('search.filters')}
          </button>
        </div>
      </div>

      {/* Sort options */}
      {showFilters && (
        <div style={{ padding: '0 20px 16px' }} className="fade-in">
          <div className="glass" style={{ borderRadius: 16, padding: '14px 16px' }}>
            <p style={{ margin: '0 0 10px', fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('search.sortBy')}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { key: 'rating', label: t('search.sort.rating') },
                { key: 'price_low', label: t('search.sort.priceLow') },
                { key: 'price_high', label: t('search.sort.priceHigh') },
                { key: 'projects', label: t('search.sort.projects') },
              ].map(opt => (
                <button
                  key={opt.key}
                  onClick={() => setSortBy(opt.key as any)}
                  style={{
                    padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                    border: 'none', fontFamily: 'Outfit, Onest, sans-serif',
                    background: sortBy === opt.key ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.08)',
                    color: sortBy === opt.key ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p style={{ margin: '14px 0 10px', fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('search.city')}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[null, ...CITIES.map(c => c.key)].map(key => {
                const on = cityFilter === key
                return (
                  <button
                    key={key ?? 'all'}
                    onClick={() => setCityFilter(key)}
                    style={{
                      padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                      border: 'none', fontFamily: 'Outfit, Onest, sans-serif',
                      background: on ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.08)',
                      color: on ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))',
                    }}
                  >
                    {key ? cityName(key) : t('search.allCities')}
                  </button>
                )
              })}
            </div>
            <p style={{ margin: '14px 0 10px', fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('account.type')}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {([null, 'person', 'agency'] as const).map(key => {
                const on = typeFilter === key
                return (
                  <button
                    key={key ?? 'all'}
                    onClick={() => setTypeFilter(key)}
                    style={{
                      padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                      border: 'none', fontFamily: 'Outfit, Onest, sans-serif',
                      background: on ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.08)',
                      color: on ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))',
                    }}
                  >
                    {key === 'person' ? t('account.persons') : key === 'agency' ? t('account.agencies') : t('account.all')}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Category chips */}
      <div className="hide-scrollbar" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '0 20px 16px' }}>
        <button
          onClick={() => setActiveCategory(null)}
          style={{
            flexShrink: 0, padding: '8px 16px', borderRadius: 20,
            border: 'none', fontSize: 13, fontWeight: 600, fontFamily: 'Outfit, Onest, sans-serif',
            background: !activeCategory ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.07)',
            color: !activeCategory ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))',
          }}
        >
          {t('search.all')}
        </button>
        {CATEGORIES.map(cat => {
          const Icon = categoryIcon(cat.key)
          const active = activeCategory === cat.key
          return (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(active ? null : cat.key as CategoryKey)}
              style={{
                flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 14px', borderRadius: 20, border: 'none',
                fontSize: 13, fontWeight: 600, fontFamily: 'Outfit, Onest, sans-serif',
                background: active ? '#0ABAB5' : 'rgba(var(--fg-rgb),0.07)',
                color: active ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon size={14} color={active ? '#080808' : 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))'} strokeWidth={1.8} />
              {categoryLabel(cat.key)}
            </button>
          )
        })}
      </div>

      {/* Cities for the chosen category: real links, so search engines find the city pages */}
      {activeCategory && categoryCities.length > 0 && (
        <nav aria-label={t('search.city')} className="hide-scrollbar" style={{ display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', padding: '0 20px 16px', marginTop: -4 }}>
          <MapPin size={14} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={2} style={{ flexShrink: 0 }} />
          {[null, ...categoryCities].map(key => {
            const on = cityFilter === key
            return (
              <a
                key={key ?? 'all'}
                href={pathFor({ name: 'search', category: activeCategory, city: key ?? undefined })}
                aria-current={on ? 'page' : undefined}
                onClick={e => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return
                  e.preventDefault()
                  setCityFilter(key)
                }}
                style={{
                  flexShrink: 0, padding: '6px 12px', borderRadius: 999, fontSize: 12.5, fontWeight: 600, textDecoration: 'none',
                  border: on ? '1px solid #0ABAB5' : '1px solid rgba(var(--fg-rgb),0.12)',
                  background: on ? 'rgba(10,186,181,0.15)' : 'transparent',
                  color: on ? 'var(--accent-text)' : 'var(--ink)',
                }}
              >
                {key ? cityName(key) : t('search.allCities')}
              </a>
            )
          })}
        </nav>
      )}

      {/* Results count */}
      <div style={{ padding: '0 20px 14px' }}>
        <p style={{ margin: 0, fontSize: 13, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))' }}>
          {t('search.found', { n: results.length })}
        </p>
      </div>

      {/* Specialist cards */}
      <div className="card-grid" style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {results.map((sp, i) => (
          <button
            key={sp.id}
            onClick={() => onNavigate({ name: 'specialist', id: sp.id })}
            className="glass fade-up"
            style={{
              borderRadius: 20, overflow: 'hidden', cursor: 'pointer',
              border: '1px solid rgba(var(--fg-rgb),0.08)',
              padding: 0, textAlign: 'left', width: '100%',
              animationDelay: `${i * 0.05}s`,
              transition: 'transform 0.15s ease',
            }}
            onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.01)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
          >
            {/* Cover */}
            <div style={{ position: 'relative' }}>
              {sp.cover ? (
                <img
                  src={sp.cover}
                  alt={sp.name}
                  style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block', background: 'var(--surface)' }}
                />
              ) : (
                <div style={{ width: '100%', height: 130, background: 'linear-gradient(135deg, #0a2a29 0%, #0ABAB5 100%)' }} />
              )}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 50%, rgba(0,0,0,0.7) 100%)' }} />
              {sp.verified && (
                <div
                  style={{
                    position: 'absolute', top: 10, right: 10,
                    background: '#0ABAB5', borderRadius: 8,
                    padding: '3px 8px', fontSize: 10, fontWeight: 800,
                    color: '#080808', display: 'flex', alignItems: 'center', gap: 4,
                  }}
                >
                  <BadgeCheck size={12} strokeWidth={2.5} /> {t('common.verified')}
                </div>
              )}
              {sp.isNew && (
                <div
                  className="badge-new"
                  style={{
                    position: 'absolute', top: 10, left: 10, borderRadius: 8, padding: '3px 9px',
                    fontSize: 10, fontWeight: 800, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 4,
                  }}
                >
                  <Sparkles size={11} strokeWidth={2.4} />
                  {t('common.new')}
                </div>
              )}
            </div>

            {/* Content */}
            <div style={{ padding: '14px 16px', display: 'flex', gap: 12 }}>
              <div style={{ position: 'relative', flexShrink: 0, alignSelf: 'flex-start' }}>
                <img
                  src={sp.avatar}
                  alt={sp.name}
                  style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', border: '2px solid #0ABAB5', background: 'var(--surface)' }}
                />
                {sp.available && (
                  <span className="online-dot" style={{
                    position: 'absolute', bottom: 1, right: 1, width: 13, height: 13,
                    borderRadius: '50%', background: 'var(--ok)', border: '2px solid var(--surface)',
                  }} />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 4 }}>
                  <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <p style={{ margin: '0 0 2px', fontSize: 16, fontWeight: 700, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>{sp.name}{sp.accountType === 'agency' && <AgencyBadge />}</p>
                    <p style={{ margin: 0, fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))', display: 'flex', alignItems: 'center', gap: 4 }}>
                      {categoryLabel(sp.categoryKey)} · <MapPin size={11} strokeWidth={2} style={{ flexShrink: 0 }} /> {citiesLabel(sp, 1, cityFilter)}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap' }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--accent-text)' }}>
                      {formatNumber(sp.price)}
                    </p>
                    <p style={{ margin: 0, fontSize: 10, color: 'rgba(var(--fg-rgb),calc(0.3 * var(--tb)))' }}>{t('common.uzs')}{t('common.perSession')}</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <StarRating rating={sp.rating} />
                  <span style={{ fontSize: 11, color: 'rgba(var(--fg-rgb),calc(0.35 * var(--tb)))' }}>{t('search.reviewsCount', { n: sp.reviews })}</span>
                  <span style={{ fontSize: 11, color: 'rgba(var(--fg-rgb),calc(0.35 * var(--tb)))' }}>{t('search.projectsCount', { n: sp.projects })}</span>
                </div>

                {/* Tags */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {sp.tags.slice(0, 3).map(tag => (
                    <span
                      key={tag}
                      style={{
                        padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 600,
                        background: 'rgba(10,186,181,0.1)', color: 'var(--accent-text)',
                        border: '1px solid rgba(10,186,181,0.2)',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        ))}

        {results.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <SearchX size={44} color="rgba(var(--fg-rgb),calc(0.25 * var(--tb)))" strokeWidth={1.5} style={{ marginBottom: 12 }} />
            <p style={{ color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', fontSize: 15 }}>{t('search.empty')}</p>
          </div>
        )}
      </div>

      <div style={{ padding: '24px 20px 0' }}>
        <JobPrompt category={activeCategory ?? undefined} city={cityFilter ?? undefined} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
