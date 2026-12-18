import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AuthGateContext } from './authGate'
import { isPrivate, pathFor, screensFromLocation, tabFor } from './lib/routes'
import { clip, setNoIndex, setPageMeta } from './lib/seo'
import { categoryLabel } from './data'
import HomeScreen from './screens/HomeScreen'
import SearchScreen from './screens/SearchScreen'
import SpecialistScreen from './screens/SpecialistScreen'
import BookingScreen from './screens/BookingScreen'
import BookingsScreen from './screens/BookingsScreen'
import JobsScreen from './screens/JobsScreen'
import { Wordmark } from './holiday'
import NewJobScreen from './screens/NewJobScreen'
import ChatScreen from './screens/ChatScreen'
import DashboardScreen from './screens/DashboardScreen'
import AuthScreen from './screens/AuthScreen'
import NamePrompt from './screens/NamePrompt'
import BlockedBanner from './BlockedBanner'
import type { CategoryKey, Screen, TabName } from './types'
import { useAppStore } from './store'
import { useI18n } from './i18n'
import { useToast } from './toast'
import { useAuth } from './auth'
import { useSpecialists } from './specialistsData'
import { citiesLabel, cityIn, cityKeysOf } from './lib/cities'
import { Home, Search, ClipboardList, MessageCircle, User, Loader2, X, type IconType } from './icons'

const TABS: { name: TabName; icon: IconType; label: Parameters<typeof import('./i18n').t>[0] }[] = [
  { name: 'home',     icon: Home,          label: 'nav.home' },
  { name: 'explore',  icon: Search,        label: 'nav.explore' },
  { name: 'bookings', icon: ClipboardList, label: 'nav.bookings' },
  { name: 'messages', icon: MessageCircle, label: 'nav.messages' },
  { name: 'profile',  icon: User,          label: 'nav.profile' },
]

function BottomNav({ activeTab, onTabChange, unreadMessages, hideOnMobile }: {
  activeTab: TabName
  onTabChange: (tab: TabName) => void
  unreadMessages: number
  /** Detail screens hide the bar on phones; on a computer the side menu always stays. */
  hideOnMobile?: boolean
}) {
  const { t } = useI18n()
  const index = Math.max(0, TABS.findIndex(tab => tab.name === activeTab))
  return (
    <div
      className={`nav-dock${hideOnMobile ? ' nav-hide-mobile' : ''}`}
      style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 430, zIndex: 100,
      }}
    >
      <div
        className="glass-dark nav-bar"
        style={{ position: 'relative', display: 'flex', padding: '8px 8px 24px', borderRadius: '24px 24px 0 0' }}
      >
        <div className="nav-brand" aria-hidden><Wordmark /></div>
        {/* Sliding highlight: glides from tab to tab */}
        <span
          aria-hidden
          className="nav-glide"
          style={{
            position: 'absolute', top: 8, bottom: 24, left: 8, width: `calc((100% - 16px) / ${TABS.length})`,
            transform: `translateX(${index * 100}%)`, transition: 'transform 0.42s cubic-bezier(.34,1.2,.5,1)',
            borderRadius: 16, background: 'rgba(10,186,181,0.15)',
          }}
        />
        {TABS.map(tab => {
          const isActive = activeTab === tab.name
          const Icon = tab.icon
          return (
            <button
              key={tab.name}
              onClick={() => onTabChange(tab.name)}
              aria-current={isActive ? 'page' : undefined}
              className="nav-tab"
              style={{
                position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                padding: '8px 0', borderRadius: 16, border: 'none', background: 'transparent', cursor: 'pointer',
              }}
            >
              <Icon
                size={22}
                strokeWidth={isActive ? 2.3 : 1.8}
                color={isActive ? 'var(--accent-text)' : 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))'}
                style={{ transform: isActive ? 'translateY(-1px) scale(1.12)' : 'scale(1)', transition: 'transform 0.3s cubic-bezier(.34,1.4,.5,1), stroke 0.25s ease' }}
              />
              <span className="nav-label" style={{
                fontSize: 10, fontWeight: isActive ? 700 : 500,
                color: isActive ? 'var(--accent-text)' : 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))',
                transition: 'color 0.25s ease',
              }}>
                {t(tab.label)}
              </span>
              {tab.name === 'messages' && unreadMessages > 0 && (
                <span className="pop-in" style={{
                  position: 'absolute', top: 2, left: '55%',
                  background: '#0ABAB5', borderRadius: 10, minWidth: 16, height: 16, padding: '0 4px', fontSize: 9, fontWeight: 900,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#080808', border: '2px solid var(--bg)', boxSizing: 'content-box',
                }}>
                  {unreadMessages}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)',
    }}>
      <Loader2 className="spin" size={30} color="var(--accent-text)" strokeWidth={2} />
    </div>
  )
}

export default function App() {
  const { t } = useI18n()
  const { user, loading: authLoading, recovering } = useAuth()
  const { loading: specialistsLoading, error: specialistsError } = useSpecialists()

  if (authLoading) return <LoadingScreen />
  if (recovering) return <AuthScreen />
  // Phone sign-ups have no name yet: ask once before showing the app.
  if (user && user.phone && !user.email && !(user.user_metadata?.full_name as string | undefined)?.trim()) return <NamePrompt />
  if (specialistsLoading) return <LoadingScreen />
  if (specialistsError) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--bg)', color: '#ff4d6d', padding: 32, textAlign: 'center', fontSize: 14, flexDirection: 'column',
      }}>
        {t('app.loadFailed')}
        <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '10px 20px', borderRadius: 12, border: 'none', background: '#0ABAB5', color: '#080808', fontWeight: 800 }}>{t('app.reload')}</button>
      </div>
    )
  }

  return <AuthenticatedApp />
}

const TAB_SCREENS: Record<TabName, Screen> = {
  home: { name: 'home' },
  explore: { name: 'search' },
  bookings: { name: 'bookings' },
  messages: { name: 'chats' },
  profile: { name: 'dashboard' },
}

/** Browser history entry: the whole screen stack, and how many app entries lie behind it. */
type HistoryEntry = { whale: true; stack: Screen[]; depth: number }

function readHistory(): HistoryEntry | null {
  const s = window.history.state as HistoryEntry | null
  return s && s.whale ? s : null
}

/** Splits a stack at its first private screen: guests see the public part and are asked to sign in. */
function splitForGuest(stack: Screen[]): { visible: Screen[]; blocked: Screen | null } {
  const i = stack.findIndex(isPrivate)
  if (i < 0) return { visible: stack, blocked: null }
  return { visible: i > 0 ? stack.slice(0, i) : [{ name: 'home' }], blocked: stack[i] }
}

/** Sign-in shown over the catalog when a guest tries something that needs an account. */
function AuthOverlay({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--bg)', overflowY: 'auto' }}>
      <button
        onClick={onClose}
        aria-label={t('gate.close')}
        style={{
          position: 'fixed', top: 14, right: 14, zIndex: 1, width: 40, height: 40, borderRadius: '50%',
          border: '1px solid rgba(var(--fg-rgb),0.12)', background: 'rgba(var(--fg-rgb),0.06)', color: 'var(--ink)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}
      >
        <X size={18} strokeWidth={2} />
      </button>
      <AuthScreen />
    </div>,
    document.body,
  )
}

function AuthenticatedApp() {
  const { user, emailJustConfirmed } = useAuth()
  const { notify } = useToast()
  const { t, lang } = useI18n()
  const { specialists, catalog } = useSpecialists()
  useEffect(() => {
    if (emailJustConfirmed) notify(t('auth.emailConfirmed'), 'success')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The address decides the first screen, so shared links and reloads open the right page.
  const [initial] = useState(() => {
    const stack = screensFromLocation(window.location)
    return user ? { visible: stack, blocked: null } : splitForGuest(stack)
  })
  const [screenStack, setScreenStack] = useState<Screen[]>(initial.visible)
  /** Set while a guest is being asked to sign in; `then` is the screen to open afterwards. */
  const [authGate, setAuthGate] = useState<{ then?: Screen } | null>(initial.blocked ? { then: initial.blocked } : null)
  const { conversations, clientChats } = useAppStore()
  const userRef = useRef(user)
  userRef.current = user

  const currentScreen = screenStack[screenStack.length - 1]
  const unreadMessages = [...conversations, ...(clientChats ?? [])].reduce((sum, c) => sum + c.unread, 0)
  // The highlighted tab follows the deepest tab-level screen (a listing opened from Search keeps Search lit).
  const activeTab = tabFor([...screenStack].reverse().find(s => s.name !== 'specialist' && s.name !== 'booking') ?? screenStack[0])

  function pushStack(stack: Screen[]) {
    setScreenStack(stack)
    const depth = (readHistory()?.depth ?? 0) + 1
    window.history.pushState({ whale: true, stack, depth } satisfies HistoryEntry, '', pathFor(stack[stack.length - 1]))
  }

  // Record the first screen in the history entry and follow the browser's Back/Forward buttons.
  useEffect(() => {
    const stack = initial.visible
    window.history.replaceState({ whale: true, stack, depth: 0 } satisfies HistoryEntry, '', pathFor(stack[stack.length - 1]))
    const onPop = () => {
      const entry = readHistory()
      const stack = entry?.stack ?? screensFromLocation(window.location)
      setScreenStack(userRef.current ? stack : splitForGuest(stack).visible)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // After signing in from the gate, continue to the screen the guest wanted.
  const pendingRef = useRef<Screen | undefined>(undefined)
  pendingRef.current = authGate?.then
  useEffect(() => {
    if (!user || !authGate) return
    const then = pendingRef.current
    setAuthGate(null)
    if (then) pushStack(then.name === 'booking' || then.name === 'chat' || then.name === 'newJob' ? [...screenStack, then] : [then])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Signing out on a private screen returns to the catalog.
  useEffect(() => {
    if (!user && screenStack.some(isPrivate)) setScreenStack(splitForGuest(screenStack).visible)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const requireAuth = useCallback((then?: Screen) => {
    if (userRef.current) return true
    setAuthGate({ then })
    return false
  }, [])

  function navigate(screen: Screen) {
    if (isPrivate(screen) && !requireAuth(screen)) return
    pushStack([...screenStack, screen])
  }

  function goBack() {
    if (screenStack.length <= 1) return
    if ((readHistory()?.depth ?? 0) > 0) {
      window.history.back()
    } else {
      // Opened straight from a link: there is no earlier app page to go back to.
      const stack = screenStack.slice(0, -1)
      setScreenStack(stack)
      window.history.replaceState({ whale: true, stack, depth: 0 } satisfies HistoryEntry, '', pathFor(stack[stack.length - 1]))
    }
  }

  /** Swaps the current screen for another, so Back doesn't return to a form already sent. */
  function replaceTop(screen: Screen) {
    const stack = [...screenStack.slice(0, -1), screen]
    setScreenStack(stack)
    window.history.replaceState({ whale: true, stack, depth: readHistory()?.depth ?? 0 } satisfies HistoryEntry, '', pathFor(screen))
  }

  /** A category or city chosen on the search screen changes the address without adding a history step. */
  function replaceSearchFilters(category: CategoryKey | null, city: string | null) {
    const top: Screen = { name: 'search', category: category ?? undefined, city: city ?? undefined }
    const stack = [...screenStack.slice(0, -1), top]
    setScreenStack(stack)
    window.history.replaceState({ whale: true, stack, depth: readHistory()?.depth ?? 0 } satisfies HistoryEntry, '', pathFor(top))
  }

  function handleTabChange(tab: TabName) {
    const screen = TAB_SCREENS[tab]
    if (isPrivate(screen) && !requireAuth(screen)) return
    pushStack([screen])
  }

  // Page title, description and canonical address for search engines and link previews.
  useEffect(() => {
    setNoIndex(isPrivate(currentScreen))
    const path = pathFor(currentScreen)
    if (currentScreen.name === 'specialist') {
      const sp = specialists.find(s => s.id === currentScreen.id)
      if (sp) {
        const category = categoryLabel(sp.categoryKey)
        setPageMeta({
          title: t('seo.specialistTitle', { name: sp.name, category, city: citiesLabel(sp, 2) }),
          description: clip(`${sp.bio ? sp.bio.trim().replace(/\.?$/, '. ') : ''}${t('seo.specialistDesc', { name: sp.name, category, city: citiesLabel(sp, 2) })}`),
          path,
          // Messengers do not show SVG previews (generated initials avatars are SVG).
          image: [sp.cover, sp.avatar].find(u => u && !/\.svg(\?|$)|\/svg(\?|$)/i.test(u)),
        })
        return
      }
    }
    if (currentScreen.name === 'search' && currentScreen.category && !currentScreen.query) {
      const category = categoryLabel(currentScreen.category)
      const { category: key, city } = currentScreen
      setPageMeta(city
        ? { title: t('seo.cityTitle', { category, where: cityIn(city) }), description: t('seo.cityDesc', { category, where: cityIn(city) }), path }
        : { title: t('seo.categoryTitle', { category }), description: t('seo.categoryDesc', { category }), path })
      // An empty page has nothing for search engines yet.
      const listed = catalog.some(s => (s.categoryKey === key || s.extraCategories.includes(key)) && (!city || cityKeysOf(s).includes(city)))
      if (!listed) setNoIndex(true)
      return
    }
    setPageMeta({ title: t('seo.homeTitle'), description: t('seo.homeDesc'), path })
  }, [currentScreen, specialists, catalog, lang, t])

  function renderScreen(screen: Screen) {
    switch (screen.name) {
      case 'home':
        return <HomeScreen onNavigate={navigate} />
      case 'search':
        return <SearchScreen initialCategory={screen.category} initialCity={screen.city} initialQuery={screen.query} onNavigate={navigate} onFiltersChange={replaceSearchFilters} />
      case 'specialist':
        return <SpecialistScreen specialistId={screen.id} onNavigate={navigate} onBack={goBack} />
      case 'booking':
        return <BookingScreen specialistId={screen.specialistId} packageId={screen.packageId} serviceId={screen.serviceId} custom={screen.custom} onNavigate={navigate} onBack={goBack} />
      case 'bookings':
        return <BookingsScreen onNavigate={navigate} />
      case 'jobs':
        return <JobsScreen view={screen.view} onNavigate={navigate} onBack={goBack} />
      case 'newJob':
        return <NewJobScreen initialCategory={screen.category} initialCity={screen.city} onBack={goBack} onCreated={() => replaceTop({ name: 'jobs' })} />
      case 'chats':
        return <ChatScreen onNavigate={navigate} onBack={goBack} />
      case 'chat':
        return <ChatScreen conversationId={screen.conversationId} onNavigate={navigate} onBack={goBack} />
      case 'dashboard':
        return <DashboardScreen onNavigate={navigate} />
      default:
        return <HomeScreen onNavigate={navigate} />
    }
  }

  const showBottomNav = !['booking', 'specialist', 'chat'].includes(currentScreen.name)

  return (
    <AuthGateContext.Provider value={{ requireAuth: () => requireAuth() }}>
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg-outer)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
      }}
    >
      {/* Desktop backdrop */}
      <div
        style={{
          position: 'fixed', inset: 0,
          background: 'radial-gradient(ellipse at 30% 20%, rgba(10,186,181,0.06) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(10,186,181,0.04) 0%, transparent 50%)',
          pointerEvents: 'none',
        }}
      />

      {/* App shell */}
      <div
        className="app-shell"
        style={{
          width: '100%',
          maxWidth: 430,
          minHeight: '100vh',
          position: 'relative',
          background: 'var(--bg)',
          backgroundImage: 'var(--shell-glow)',
          boxShadow: 'var(--shell-shadow)',
          overflow: 'hidden',
        }}
      >
        {/* Screen content */}
        <div
          key={currentScreen.name + (currentScreen.name === 'specialist' ? (currentScreen as any).id : '') + (currentScreen.name === 'chat' ? (currentScreen as any).conversationId : '')}
          className="screen-enter screen-wrap"
          data-screen={currentScreen.name}
          style={{ minHeight: '100vh' }}
        >
          <BlockedBanner />
          {renderScreen(currentScreen)}
        </div>

        {/* Bottom nav */}
        <BottomNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          unreadMessages={unreadMessages}
          hideOnMobile={!showBottomNav}
        />
      </div>
      {authGate && !user && <AuthOverlay onClose={() => setAuthGate(null)} />}
    </div>
    </AuthGateContext.Provider>
  )
}
