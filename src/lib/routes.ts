import type { Screen, TabName } from '../types'
import { allCategories, slugForCategory, categoryForSlug } from './categories'
import { CITIES, splitCitySlug } from './cityList'

/** The public address of the site: used for canonical links and the sitemap. */
export const SITE_URL = 'https://whaleapp.uz'


/** Screens that need an account: guests are asked to sign in before opening them. */
export function isPrivate(screen: Screen): boolean {
  return ['booking', 'bookings', 'chats', 'chat', 'dashboard', 'jobs', 'newJob'].includes(screen.name)
}

export function tabFor(screen: Screen): TabName {
  switch (screen.name) {
    case 'search': return 'explore'
    case 'bookings':
    case 'jobs':
    case 'newJob': return 'bookings'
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
    case 'search': {
      if (screen.category && !screen.query) {
        const slug = slugForCategory(screen.category)
        if (slug) return screen.city ? `/${slug}-${screen.city}` : `/${slug}`
      }
      const params = new URLSearchParams()
      if (screen.query) params.set('q', screen.query)
      else if (screen.category) params.set('category', screen.category)
      if (screen.city) params.set('city', screen.city)
      return params.size ? `/search?${params}` : '/search'
    }
    case 'specialist': return `/specialist/${encodeURIComponent(screen.id)}`
    case 'booking': return `/specialist/${encodeURIComponent(screen.specialistId)}/book`
    case 'bookings': return '/bookings'
    case 'jobs': return screen.view === 'feed' ? '/jobs?view=feed' : '/jobs'
    case 'newJob': {
      const params = new URLSearchParams()
      if (screen.category) params.set('category', screen.category)
      if (screen.city) params.set('city', screen.city)
      return params.size ? `/jobs/new?${params}` : '/jobs/new'
    }
    case 'chats':
    case 'chat': return '/chats'
    case 'dashboard': return '/profile'
  }
}

/** "/videograf" or "/videograf-tashkent" -> what to show; null for any other address. */
function searchForSlug(slug: string): Screen | null {
  // A category an admin named "...-tashkent" wins over the category + city reading.
  const whole = categoryForSlug(slug)
  if (whole) return { name: 'search', category: whole }
  const split = splitCitySlug(slug)
  const category = split && categoryForSlug(split.categorySlug)
  return split && category ? { name: 'search', category, city: split.city.key } : null
}

const APP_PATHS = ['specialist', 'search', 'bookings', 'chats', 'profile', 'jobs']

/** True for a category address this browser doesn't know yet, e.g. a category added since the app was built. */
export function needsFreshCategories(pathname: string): boolean {
  const parts = pathname.split('/').filter(Boolean)
  return parts.length === 1 && !APP_PATHS.includes(parts[0]) && !searchForSlug(parts[0])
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
    const city = CITIES.find(c => c.key === params.get('city'))?.key
    return [{ name: 'search', query: q || undefined, category: category || undefined, city }]
  }
  const search = searchForSlug(first)
  if (search) return [search]
  if (first === 'jobs') {
    const params = new URLSearchParams(loc.search)
    if (second !== 'new') return [{ name: 'bookings' }, { name: 'jobs', view: params.get('view') === 'feed' ? 'feed' : undefined }]
    const category = params.get('category')
    return [{ name: 'home' }, {
      name: 'newJob',
      category: allCategories().find(c => c.active && c.key === category)?.key,
      city: CITIES.find(c => c.key === params.get('city'))?.key,
    }]
  }
  if (first === 'bookings') return [{ name: 'bookings' }]
  if (first === 'chats') return [{ name: 'chats' }]
  if (first === 'profile') return [{ name: 'dashboard' }]
  return [{ name: 'home' }]
}
