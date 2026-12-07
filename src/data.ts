import { t, formatNumber } from './i18n'
import type { Key } from './locales/en'
import { categoryName } from './lib/categories'
import type { Billing, Currency, ListingService } from './types'

// Categories live in the database (admin-managed); see lib/categories.ts.
export function categoryLabel(key: string): string {
  return categoryName(key)
}

// Booking packages. Prices are derived from the specialist's own per-session
// price (sessions x price, minus a bulk discount), so the amount charged always
// matches what the specialist advertises.
const PLAN_TEMPLATES = [
  { id: 'sub1', canonical: 'One-time Shoot', level: 'single' as const, sessions: 1, discount: 0, popular: false },
  { id: 'sub2', canonical: 'Basic', level: 'bronze' as const, sessions: 5, discount: 0.1, popular: false },
  { id: 'sub3', canonical: 'Standard', level: 'silver' as const, sessions: 10, discount: 0.15, popular: true },
  { id: 'sub4', canonical: 'Premium', level: 'gold' as const, sessions: 20, discount: 0.2, popular: false },
]

export function getSubscriptionPlans(basePrice: number) {
  return PLAN_TEMPLATES.map(p => ({
    ...p,
    name: t(`plan.${p.id}.name` as Key),
    description: t(`plan.${p.id}.desc` as Key),
    price: Math.round((p.sessions * basePrice * (1 - p.discount)) / 1000) * 1000,
  }))
}

/** Order service names are stored in English; show them in the active language. */
export function localizeService(stored: string): string {
  if (stored === CUSTOM_QUOTE_SERVICE) return t('price.customQuote')
  const plan = PLAN_TEMPLATES.find(p => p.canonical === stored)
  return plan ? t(('plan.' + plan.id + '.name') as Key) : stored
}

export const AVAILABLE_SLOTS = ['09:00', '11:00', '13:00', '15:00', '17:00']

/** Service name the database stores for a custom quote request. */
export const CUSTOM_QUOTE_SERVICE = 'Custom quote'

export function formatPrice(amount: number, currency: Currency = 'UZS') {
  return currency === 'USD' ? `$${formatNumber(amount)}` : `${formatNumber(amount)} ${t('common.uzs')}`
}

/** An order's price: "Price on request" until a quote is agreed, "/ month" for monthly services. */
export function formatOrderPrice(o: { amount: number; currency: Currency; billing: Billing }) {
  if (o.billing === 'quote' && o.amount === 0) return t('price.onRequest')
  return formatPrice(o.amount, o.currency) + (o.billing === 'monthly' ? ` ${t('price.perMonth')}` : '')
}

/** A price-list line as clients see it: "from 500 000 sum", "$300 / month", "Price on request". */
export function formatServicePrice(s: Pick<ListingService, 'billing' | 'price' | 'priceFrom' | 'currency'>) {
  if (s.billing === 'quote' || s.price == null) return t('price.onRequest')
  const base = formatPrice(s.price, s.currency)
  return (s.priceFrom ? `${t('common.from')} ${base}` : base) + (s.billing === 'monthly' ? ` ${t('price.perMonth')}` : '')
}

/** Short details line: "5 sessions · 10 works · Delivery: 5 days" / "8 videos a month · 4 shooting days". */
export function serviceDetails(s: Pick<ListingService, 'billing' | 'sessions' | 'quantity' | 'shootDays' | 'duration'>) {
  const parts: string[] = []
  if (s.billing === 'monthly') {
    if (s.quantity) parts.push(t('price.videosPerMonth', { n: s.quantity }))
    if (s.shootDays) parts.push(t('price.shootDaysN', { n: s.shootDays }))
  } else {
    if (s.billing === 'package') parts.push(t('price.sessions', { n: s.sessions }))
    if (s.quantity) parts.push(t('price.qty', { n: s.quantity }))
    if (s.duration) parts.push(t('price.deadline', { d: s.duration }))
  }
  return parts.join(' · ')
}

/** Sum of UZS amounts only: other currencies are never converted. */
export function sumUzs(items: { amount: number; currency: Currency }[]) {
  return items.reduce((sum, o) => sum + (o.currency === 'UZS' ? o.amount : 0), 0)
}

export function getLevelConfig(level: string) {
  const colors: Record<string, string> = {
    bronze: '#CD7F32',
    silver: '#C0C0C0',
    gold: '#FFD700',
    platinum: '#E5E4E2',
  }
  const key = level in colors ? level : 'bronze'
  return { label: t(`level.${key}` as Key), color: colors[key] }
}
