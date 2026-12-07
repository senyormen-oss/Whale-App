import type { Screen, TabName } from '../types'
import { slugForCategory, categoryForSlug } from './categories'

/** The public address of the site: used for canonical links and the sitemap. */
export const SITE_URL = 'https://whaleapp.uz'


/** Screens that need an account: guests are asked to sign in before opening them. */
export function isPrivate(screen: Screen): boolean {
  return ['booking', 'bookings', 'chats', 'chat', 'dashboard'].includes(screen.name)
}

export function tabFor(screen: Screen): TabName {
  switch (screen.name) {
    case 'search': return 'explore'
    case 'bookings': return 'bookings'
    case 'chats':
    case 'chat': return 'messages'
    case 'dashboard': return 'profile'
    default: return 'home'
  }
}

/** The address shown in the browser for a screen. */
export function pathFor(screen: Screen): string {
  switch (screen.name) {
    case 'home': return '/'
    case 'search':
      if (screen.category && !screen.query) {
        const slug = slugForCategory(screen.category)
        return slug ? `/${slug}` : `/search?category=${encodeURIComponent(screen.category)}`
      }
      return screen.query ? `/search?q=${encodeURIComponent(screen.query)}` : '/search'
    case 'specialist': return `/specialist/${encodeURIComponent(screen.id)}`
    case 'booking': return `/specialist/${encodeURIComponent(screen.specialistId)}/book`
    case 'bookings': return '/bookings'
    case 'chats':
    case 'chat': return '/chats'
    case 'dashboard': return '/profile'
  }
}

/** Rebuilds the screen stack from an address, so links and reloads open the right page. */
export function screensFromLocation(loc: { pathname: string; search: string; hash: string }): Screen[] {
  // Older "share profile" links: https://site/#specialist/<id>
  const legacy = loc.hash.match(/^#specialist\/([\w-]+)$/)
  if (legacy) return [{ name: 'home' }, { name: 'specialist', id: legacy[1] }]

  const parts = loc.pathname.split('/').filter(Boolean).map(p => decodeURIComponent(p))
  const [first, second, third] = parts
  if (!first) return [{ name: 'home' }]

  if (first === 'specialist' && second && /^[\w-]+$/.test(second)) {
    const specialist: Screen = { name: 'specialist', id: second }
    return third === 'book'
      ? [{ name: 'home' }, specialist, { name: 'booking', specialistId: second }]
      : [{ name: 'home' }, specialist]
  }
  if (first === 'search') {
    const params = new URLSearchParams(loc.search)
    const q = params.get('q')?.trim()
    const category = params.get('category')?.trim()
    return [{ name: 'search', query: q || undefined, category: category || undefined }]
  }
  const categoryKey = categoryForSlug(first)
  if (categoryKey) return [{ name: 'search', category: categoryKey }]
  if (first === 'bookings') return [{ name: 'bookings' }]
  if (first === 'chats') return [{ name: 'chats' }]
  if (first === 'profile') return [{ name: 'dashboard' }]
  return [{ name: 'home' }]
}
