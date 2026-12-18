import { useEffect, useState } from 'react'
import { categoryLabel } from '../data'
import { useCategories, categoryIcon } from '../lib/categories'
import type { Screen } from '../types'
import { useAppStore } from '../store'
import { useAuth } from '../auth'
import { useSpecialists } from '../specialistsData'
import { useI18n, formatNumber } from '../i18n'
import UserAvatar from '../UserAvatar'
import { useAuthGate } from '../authGate'
import { pathFor } from '../lib/routes'
import { useNotifications, describeNotification, type AppNotification } from '../notifications'
import { citiesLabel } from '../lib/cities'
import AgencyBadge from '../AgencyBadge'
import JobPrompt from '../JobPrompt'
import { BannerFir, Garland, Snow, holidayYear } from '../holiday'
import { LEVEL_ICONS, Bell, Search, BadgeCheck, Star, Sparkles, MessageSquareText, User, Briefcase, X, ClipboardList } from '../icons'

function greetingKey() {
  const h = new Date().getHours()
  if (h < 5) return 'home.greeting.night' as const
  if (h < 12) return 'home.greeting.morning' as const
  if (h < 18) return 'home.greeting.afternoon' as const
  return 'home.greeting.evening' as const
}

interface Props {
  onNavigate: (screen: Screen) => void
}

function StarRating({ rating }: { rating: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <Star size={12} color="#FFD700" fill="#FFD700" strokeWidth={0} />
      <span style={{ color: 'var(--ink)', fontSize: 11, fontWeight: 600 }}>{rating}</span>
    </span>
  )
}

function LevelBadge({ level }: { level: string }) {
  const cfg = LEVEL_ICONS[level as keyof typeof LEVEL_ICONS] ?? LEVEL_ICONS.bronze
  const Icon = cfg.icon
  return <Icon size={15} color={cfg.color} strokeWidth={2} />
}

export default function HomeScreen({ onNavigate }: Props) {
  const CATEGORIES = useCategories().filter(c => c.active)
  const { t } = useI18n()
  const [searchValue, setSearchValue] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const { conversations, notificationsEnabled, markConversationRead } = useAppStore()
  const { catalog: specialists } = useSpecialists()
  const { user } = useAuth()
  const { requireAuth } = useAuthGate()
  const firstName = ((user?.user_metadata?.full_name as string) || '').trim().split(' ')[0]

  useEffect(() => {
    if (!showNotifications) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowNotifications(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showNotifications])

  const featured = specialists.filter(s => s.reviews > 0).sort((a, b) => b.rating - a.rating).slice(0, 5)
  // Newest first, one card per account (an agency with several listings shows once).
  const newOnes = specialists
    .filter(s => s.isNew)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((s, i, all) => !s.ownerId || all.findIndex(o => o.ownerId === s.ownerId) === i)
    .slice(0, 6)
  const unreadConversations = conversations.filter(c => c.unread > 0)
  const { items: notifications, unread: unreadNotifications, markAllRead } = useNotifications()
  const recent = notifications.slice(0, 12)
  const hasNotifications = notificationsEnabled && (unreadConversations.length > 0 || unreadNotifications > 0)

  function toggleNotifications() {
    setShowNotifications(v => {
      if (!v) window.setTimeout(markAllRead, 1500)
      return !v
    })
  }

  function openNotification(n: AppNotification) {
    setShowNotifications(false)
    if (n.kind === 'new_job') return onNavigate({ name: 'jobs', view: 'feed' })
    if (n.kind === 'job_response') return onNavigate({ name: 'jobs' })
    const forSpecialist = n.kind === 'new_request' || n.kind === 'client_cancelled' || n.kind.startsWith('listing_')
    onNavigate(forSpecialist ? { name: 'dashboard' } : { name: 'bookings' })
  }

  function openConversation(conversationId: string) {
    markConversationRead(conversationId)
    setShowNotifications(false)
    onNavigate({ name: 'chat', conversationId })
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    onNavigate({ name: 'search', query: searchValue.trim() || undefined })
  }

  const newYear = holidayYear()
  // Before the holidays: book for them. After midnight on 1 January: congratulations.
  const promo = newYear === null ? 'home.promo' : newYear > new Date().getFullYear() ? 'home.newYear' : 'home.january'

  return (
    <div style={{ minHeight: '100%', paddingBottom: 100 }}>

      {/* Header */}
      <div className="screen-header" style={{ position: 'relative', padding: '56px 20px 24px', background: 'linear-gradient(180deg, var(--bg-header) 0%, transparent 100%)' }}>
        {newYear !== null && <><Garland /><Snow /></>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
          <div>
            <p style={{ color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))', fontSize: 13, margin: '0 0 4px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              {user ? t(greetingKey()) : t('home.welcomeGuest')}
            </p>
            <h1 className="gradient-text" style={{ margin: 0, fontSize: 26, fontWeight: 800, lineHeight: 1.2 }}>
              {/* Guests: "Welcome to Whale / Find a specialist"; members: their first name, or "Welcome" if none is set. */}
              {!user ? t('home.guestTitle') : firstName || t('home.welcome')}
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', position: 'relative' }}>
            <button
              onClick={toggleNotifications}
              aria-label={t('home.notifications')}
              style={{
                width: 44, height: 44, borderRadius: '50%', border: 'none',
                background: showNotifications ? 'rgba(10,186,181,0.18)' : 'rgba(var(--fg-rgb),0.07)', color: 'var(--ink)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
              }}
            >
              <Bell size={19} color="var(--ink)" strokeWidth={1.8} />
              {hasNotifications && (
                <span style={{
                  position: 'absolute', top: 8, right: 8, width: 8, height: 8,
                  borderRadius: '50%', background: '#0ABAB5', border: '2px solid var(--bg)',
                }} />
              )}
            </button>

            {showNotifications && (
              <div
                aria-hidden
                onClick={() => setShowNotifications(false)}
                style={{ position: 'fixed', inset: 0, zIndex: 199 }}
              />
            )}
            {showNotifications && (
              <div
                className="glass pop-in"
                style={{
                  position: 'absolute', top: 52, right: 0, width: 320, maxWidth: 'calc(100vw - 40px)', maxHeight: 440, overflowY: 'auto', zIndex: 200,
                  borderRadius: 16, border: '1px solid rgba(var(--fg-rgb),0.1)',
                  overflow: 'hidden', boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
                  background: 'var(--sheet)',
                }}
              >
                <div style={{ padding: '10px 10px 10px 16px', borderBottom: '1px solid rgba(var(--fg-rgb),0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{t('home.notifications')}</p>
                  <button
                    onClick={() => setShowNotifications(false)}
                    aria-label={t('common.close')}
                    style={{ width: 28, height: 28, borderRadius: '50%', border: 'none', background: 'rgba(var(--fg-rgb),0.08)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X size={14} strokeWidth={2.2} />
                  </button>
                </div>
                {recent.map(n => {
                  const { title, detail } = describeNotification(n)
                  return (
                    <button
                      key={n.id}
                      onClick={() => openNotification(n)}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 16px', border: 'none',
                        background: n.read ? 'none' : 'rgba(10,186,181,0.08)', borderBottom: '1px solid rgba(var(--fg-rgb),0.05)', textAlign: 'left', cursor: 'pointer',
                      }}
                    >
                      <ClipboardList size={15} color="var(--accent-text)" strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: '0 0 2px', fontSize: 12.5, fontWeight: n.read ? 600 : 800, color: 'var(--ink)', overflowWrap: 'anywhere' }}>{title}</p>
                        {detail && <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.4, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', overflowWrap: 'anywhere' }}>{detail}</p>}
                      </div>
                    </button>
                  )
                })}
                {unreadConversations.length === 0 && recent.length === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                    <p style={{ margin: 0, fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))' }}>{t('home.caughtUp')}</p>
                  </div>
                ) : (
                  unreadConversations.map(conv => {
                    const sp = specialists.find(s => s.id === conv.specialistId)
                    if (!sp) return null
                    return (
                      <button
                        key={conv.id}
                        onClick={() => openConversation(conv.id)}
                        style={{
                          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 16px', background: 'none', border: 'none',
                          borderBottom: '1px solid rgba(var(--fg-rgb),0.05)', textAlign: 'left', cursor: 'pointer',
                        }}
                      >
                        <MessageSquareText size={15} color="var(--accent-text)" strokeWidth={1.8} style={{ flexShrink: 0 }} />
                        <div style={{ flex: 1, overflow: 'hidden' }}>
                          <p style={{ margin: '0 0 1px', fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>{sp.name}</p>
                          <p style={{ margin: 0, fontSize: 11, color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {conv.lastMessage}
                          </p>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            )}

            {user ? <UserAvatar size={44} /> : (
              <button
                onClick={() => requireAuth()}
                className="tiffany-glow"
                style={{ height: 44, padding: '0 18px', borderRadius: 22, border: 'none', background: '#0ABAB5', color: '#080808', fontWeight: 800, fontSize: 14, fontFamily: 'Outfit, Onest, sans-serif' }}
              >
                {t('auth.signIn')}
              </button>
            )}
          </div>
        </div>

        {/* Specialists strip: round avatars you can swipe through, like stories */}
        {specialists.length > 0 && (
          <div
            className="hide-scrollbar"
            aria-label={t('home.top')}
            style={{ display: 'flex', gap: 14, overflowX: 'auto', scrollSnapType: 'x mandatory', margin: '0 -20px 20px', padding: '2px 20px 4px' }}
          >
            {[...specialists]
              .sort((a, b) => Number(!!b.cover) - Number(!!a.cover) || b.rating - a.rating || b.reviews - a.reviews)
              // One circle per account: an agency with several listings shows once.
              .filter((sp, i, all) => !sp.ownerId || all.findIndex(o => o.ownerId === sp.ownerId) === i)
              .slice(0, 15)
              .map(sp => (
                <button
                  key={sp.id}
                  onClick={() => onNavigate({ name: 'specialist', id: sp.id })}
                  style={{ flexShrink: 0, width: 72, scrollSnapAlign: 'start', background: 'none', border: 'none', padding: 0, color: 'var(--ink)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
                >
                  <span style={{ position: 'relative', width: 66, height: 66, borderRadius: '50%', padding: 2.5, background: 'conic-gradient(from 210deg, #0ABAB5, #7FE3DF, #0ABAB5, #0A7F7B, #0ABAB5)' }}>
                    <img
                      src={sp.avatar}
                      alt=""
                      loading="lazy"
                      style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', display: 'block', border: '2.5px solid var(--bg)', boxSizing: 'border-box', background: 'var(--surface)' }}
                    />
                    {sp.verified && (
                      <span style={{ position: 'absolute', right: 0, bottom: 0, width: 20, height: 20, borderRadius: '50%', background: '#0ABAB5', border: '2px solid var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <BadgeCheck size={11} color="#080808" strokeWidth={2.6} />
                      </span>
                    )}
                  </span>
                  <span style={{ width: '100%', fontSize: 11.5, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {sp.name}
                  </span>
                  <span style={{ width: '100%', marginTop: -4, fontSize: 10, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center', color: sp.accountType === 'agency' ? '#7a4fd6' : 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', fontWeight: sp.accountType === 'agency' ? 700 : 400 }}>
                    {sp.accountType === 'agency' ? t('account.agency') : categoryLabel(sp.categoryKey)}
                  </span>
                </button>
              ))}
          </div>
        )}

        {/* Search bar */}
        <form onSubmit={handleSearch}>
          <div
            className="glass"
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '14px 18px', borderRadius: 16,
            }}
          >
            <Search size={17} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={1.8} />
            <input
              value={searchValue}
              onChange={e => setSearchValue(e.target.value)}
              placeholder={t('home.searchPlaceholder')}
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: 'var(--ink)', fontSize: 15, fontFamily: 'Outfit, Onest, sans-serif',
              }}
            />
            <button
              type="submit"
              style={{
                background: '#0ABAB5', border: 'none', borderRadius: 10,
                padding: '6px 14px', color: '#080808', fontWeight: 700, fontSize: 13,
                fontFamily: 'Outfit, Onest, sans-serif',
              }}
            >
              {t('home.find')}
            </button>
          </div>
        </form>
      </div>

      {/* Promo banner */}
      <div style={{ padding: '0 20px', marginBottom: 28 }}>
        <div
          className="fade-up on-dark"
          style={{
            borderRadius: 20, overflow: 'hidden', position: 'relative',
            background: 'linear-gradient(135deg, #0a2a29 0%, #0ABAB5 100%)',
            padding: '24px 20px', minHeight: 130,
          }}
        >
          {newYear !== null ? <><BannerFir /><Snow count={14} /></> : (
            <>
              <div style={{ position: 'absolute', top: -30, right: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(var(--fg-rgb),0.06)' }} />
              <div style={{ position: 'absolute', bottom: -20, right: 30, width: 80, height: 80, borderRadius: '50%', background: 'rgba(var(--fg-rgb),0.04)' }} />
            </>
          )}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))', marginBottom: 6 }}>
              <Sparkles size={13} color="rgba(var(--fg-rgb),calc(0.8 * var(--tb)))" strokeWidth={2} />
              {t(`${promo}.badge`, { year: newYear ?? '' })}
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6, lineHeight: 1.2 }}>
              {t(`${promo}.title`)}
            </div>
            <div style={{ fontSize: 13, color: 'rgba(var(--fg-rgb),calc(0.75 * var(--tb)))', marginBottom: 16, paddingRight: newYear !== null ? 84 : 0 }}>
              {t(`${promo}.subtitle`)}
            </div>
            <button
              onClick={() => onNavigate({ name: 'search' })}
              style={{
                background: 'white', border: 'none', borderRadius: 10,
                padding: '9px 18px', color: '#080808', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap',
                fontFamily: 'Outfit, Onest, sans-serif',
              }}
            >
              {t('home.promo.cta')} →
            </button>
          </div>
        </div>
      </div>

      {/* Describe the task instead of searching */}
      <div style={{ padding: '0 20px', marginBottom: 28 }}>
        <JobPrompt onNavigate={onNavigate} />
      </div>

      {/* Categories */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 20px', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t('home.categories')}</h2>
          <button
            onClick={() => onNavigate({ name: 'search' })}
            style={{ background: 'none', border: 'none', color: 'var(--accent-text)', fontSize: 13, fontWeight: 600 }}
          >
            {t('common.seeAll')}
          </button>
        </div>
        <div className="hide-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 20px' }}>
          {CATEGORIES.map(cat => {
            const Icon = categoryIcon(cat.key)
            return (
              <button
                key={cat.key}
                onClick={() => onNavigate({ name: 'search', category: cat.key })}
                style={{
                  flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
                  gap: 8, padding: '14px 18px', borderRadius: 16,
                  background: 'rgba(var(--fg-rgb),0.05)', border: '1px solid rgba(var(--fg-rgb),0.08)',
                  color: 'var(--ink)', cursor: 'pointer', minWidth: 78,
                  transition: 'transform 0.15s ease',
                }}
                onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
              >
                <span style={{
                  width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: `${cat.color}1a`,
                }}>
                  <Icon size={20} color={cat.color} strokeWidth={1.8} />
                </span>
                <span style={{ fontSize: 10, fontWeight: 600, opacity: 0.8, textAlign: 'center', lineHeight: 1.3, maxWidth: 60 }}>
                  {categoryLabel(cat.key)}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {specialists.length === 0 && (
        <div style={{ padding: '0 20px', marginBottom: 32 }}>
          <div className="glass" style={{ borderRadius: 18, padding: 20, textAlign: 'center', color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))', fontSize: 14, lineHeight: 1.6 }}>
            {t('home.noSpecialists')}
          </div>
        </div>
      )}

      {/* Top Specialists */}
      {featured.length > 0 && (
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 20px', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Star size={17} color="#FFD700" fill="#FFD700" strokeWidth={0} /> {t('home.top')}
          </h2>
          <button
            onClick={() => onNavigate({ name: 'search' })}
            style={{ background: 'none', border: 'none', color: 'var(--accent-text)', fontSize: 13, fontWeight: 600 }}
          >
            {t('common.seeAll')}
          </button>
        </div>
        <div className="hide-scrollbar" style={{ display: 'flex', gap: 14, overflowX: 'auto', padding: '0 20px' }}>
          {featured.map(sp => (
            <button
              key={sp.id}
              onClick={() => onNavigate({ name: 'specialist', id: sp.id })}
              style={{
                flexShrink: 0, width: 180, borderRadius: 20, overflow: 'hidden',
                background: 'rgba(var(--fg-rgb),0.05)', border: '1px solid rgba(var(--fg-rgb),0.08)',
                cursor: 'pointer', padding: 0, textAlign: 'left',
                transition: 'transform 0.15s ease',
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.03)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
            >
              <div style={{ position: 'relative' }}>
                {sp.cover ? (
                  <img
                    src={sp.cover}
                    alt={sp.name}
                    style={{ width: '100%', height: 110, objectFit: 'cover', display: 'block', background: 'var(--surface)' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: 110, background: 'linear-gradient(135deg, #0a2a29 0%, #0ABAB5 100%)' }} />
                )}
                {sp.verified && (
                  <span
                    className="verified-pulse"
                    style={{
                      position: 'absolute', top: 8, right: 8,
                      background: '#0ABAB5', borderRadius: '50%',
                      width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <BadgeCheck size={13} color="#080808" strokeWidth={2.5} />
                  </span>
                )}
                <img
                  src={sp.avatar}
                  alt=""
                  style={{
                    position: 'absolute', bottom: -16, left: 12,
                    width: 36, height: 36, borderRadius: '50%', objectFit: 'cover',
                    border: '2px solid #0ABAB5', background: 'var(--surface)',
                  }}
                />
              </div>
              <div style={{ padding: '22px 12px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <p style={{ margin: '0 0 2px', fontSize: 13, fontWeight: 700, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>{sp.name}{sp.accountType === 'agency' && <AgencyBadge />}</p>
                    <p style={{ margin: '0 0 6px', fontSize: 11, color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))' }}>{categoryLabel(sp.categoryKey)}</p>
                  </div>
                  <LevelBadge level={sp.level} />
                </div>
                <StarRating rating={sp.rating} />
                <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--accent-text)', fontWeight: 600 }}>
                  {t('common.from')} {formatNumber(sp.price)} {t('common.uzs')}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
      )}

      {/* New Specialists */}
      {newOnes.length > 0 && (
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 20px', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--accent-text)" strokeWidth={2} /> {t('home.new')}
          </h2>
        </div>
        <div className="card-grid" style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 12 }}>
          {newOnes.map(sp => (
            <button
              key={sp.id}
              onClick={() => onNavigate({ name: 'specialist', id: sp.id })}
              className="glass"
              style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '14px 16px', borderRadius: 18, cursor: 'pointer',
                border: '1px solid rgba(var(--fg-rgb),0.08)', textAlign: 'left',
                transition: 'transform 0.15s ease',
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.01)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
            >
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <img
                  src={sp.avatar}
                  alt={sp.name}
                  style={{ width: 54, height: 54, borderRadius: '50%', objectFit: 'cover', background: 'var(--surface)' }}
                />
                {sp.available && (
                  <span className="online-dot" style={{
                    position: 'absolute', bottom: 1, right: 1,
                    width: 13, height: 13, borderRadius: '50%',
                    background: 'var(--ok)', border: '2px solid var(--bg)',
                  }} />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <p style={{ margin: 0, minWidth: 0, fontSize: 15, fontWeight: 700, color: 'var(--ink)', overflowWrap: 'anywhere' }}>{sp.name}</p>
                  {sp.verified && <BadgeCheck size={14} color="var(--accent-text)" strokeWidth={2} style={{ flexShrink: 0 }} />}
                </div>
                <p style={{ margin: '0 0 4px', fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))' }}>{categoryLabel(sp.categoryKey)} · {citiesLabel(sp, 1)}</p>
                {/* The badge sits here, not by the name: a long name plus the badge pushed the price out of the card. */}
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px' }}>
                  <StarRating rating={sp.rating} />
                  {sp.accountType === 'agency' && <AgencyBadge />}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap' }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--accent-text)' }}>
                  {formatNumber(sp.price)}
                </p>
                <p style={{ margin: 0, fontSize: 10, color: 'rgba(var(--fg-rgb),calc(0.35 * var(--tb)))' }}>{t('common.uzs')}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
      )}

      {/* Offer your services */}
      <div style={{ padding: '0 20px' }}>
        <div
          className="glass"
          style={{
            borderRadius: 20, padding: '20px',
            border: '1px solid rgba(10,186,181,0.25)',
            background: 'linear-gradient(135deg, rgba(10,186,181,0.08) 0%, rgba(10,186,181,0.03) 100%)',
          }}
        >
          <div style={{
            width: 44, height: 44, borderRadius: 12, marginBottom: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(10,186,181,0.15)',
          }}>
            <Briefcase size={22} color="var(--accent-text)" strokeWidth={1.8} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>{t('home.offer.title')}</h3>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))', lineHeight: 1.5 }}>
            {t('home.offer.text')}
          </p>
          <button
            onClick={() => onNavigate({ name: 'dashboard' })}
            style={{
              background: '#0ABAB5', border: 'none', borderRadius: 12,
              padding: '11px 20px', color: '#080808', fontWeight: 700, fontSize: 14,
              fontFamily: 'Outfit, Onest, sans-serif', width: '100%',
            }}
            className="tiffany-glow"
          >
            {t('home.offer.cta')} →
          </button>
        </div>
      </div>

      {/* About Whale: plain text plus real links, so search engines (and
          people) understand what the site is and can reach every category. */}
      <section aria-labelledby="about-whale" style={{ padding: '28px 20px 8px' }}>
        <h2 id="about-whale" style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>{t('home.about.title')}</h2>
        <p style={{ margin: '0 0 8px', fontSize: 13, lineHeight: 1.6, color: 'rgba(var(--fg-rgb),calc(0.6 * var(--tb)))' }}>
          {t('home.about.p1')}
        </p>
        <p style={{ margin: '0 0 14px', fontSize: 13, lineHeight: 1.6, color: 'rgba(var(--fg-rgb),calc(0.6 * var(--tb)))' }}>
          {t('home.about.p2')}
        </p>
        <nav aria-label={t('home.categories')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CATEGORIES.map(cat => {
            const screen: Screen = { name: 'search', category: cat.key }
            return (
              <a
                key={cat.key}
                href={pathFor(screen)}
                onClick={e => { e.preventDefault(); onNavigate(screen) }}
                style={{
                  fontSize: 12, fontWeight: 600, padding: '6px 10px', borderRadius: 999, textDecoration: 'none',
                  color: 'var(--accent-text)', background: 'rgba(10,186,181,0.08)', border: '1px solid rgba(10,186,181,0.2)',
                }}
              >
                {categoryLabel(cat.key)}
              </a>
            )
          })}
        </nav>
        <p style={{ margin: '18px 0 0', fontSize: 11, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))' }}>
          © {new Date().getFullYear()} Whale · whaleapp.uz
        </p>
      </section>

    </div>
  )
}
