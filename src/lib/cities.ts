import { getLang } from '../i18n'
import { CITIES } from './cityList'

export { CITIES }

export const MAX_CITIES = 5

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '',
  э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'k', ғ: 'g', ҳ: 'h',
}

/** One Latin spelling for comparing: "Самарканд", "Samarqand" and "Samarkand" become equal. */
function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, ch => CYR[ch] ?? ch)
    .replace(/[`'’ʻʼ‘]/g, '')
    .replace(/q/g, 'k')
    .replace(/x/g, 'h')
    .replace(/dj|dzh/g, 'j')
    .replace(/[^a-z0-9]+/g, '')
}

/** Finds the city a free-text value (older listings) refers to, e.g. "Samarqand" -> 'samarkand'. */
export function cityKeyFor(text: string): string | undefined {
  const n = norm(text)
  if (!n) return undefined
  return CITIES.find(c => [c.ru, c.uz, c.en, ...(c.aliases ?? [])].some(v => {
    const m = norm(v)
    return n === m || (n.length >= 4 && (n.startsWith(m) || m.startsWith(n)))
  }))?.key
}

export function cityName(key: string): string {
  const c = CITIES.find(x => x.key === key)
  if (!c) return key
  return c[getLang() as 'ru' | 'uz' | 'en'] || c.en
}

/** "в Ташкенте", "Toshkentda", "in Tashkent": the city as it reads after a profession. */
export function cityIn(key: string): string {
  const c = CITIES.find(x => x.key === key)
  if (!c) return key
  const lang = getLang()
  if (lang === 'ru') return c.ruIn
  if (key === 'online') return (lang === 'uz' ? c.uz : c.en).toLowerCase()
  return lang === 'uz' ? `${c.uz}da` : `in ${c.en}`
}

/** The cities of a listing as keys, reading older free-text listings too. */
export function cityKeysOf(sp: { cities?: string[]; city: string }): string[] {
  if (sp.cities && sp.cities.length) return sp.cities
  return sp.city
    .split(/[\/,;]+/)
    .map(part => cityKeyFor(part.trim()))
    .filter((k): k is string => !!k)
}

/** Text to show for a listing's cities. `max` shortens long lists to "Tashkent +2". */
export function citiesLabel(sp: { cities?: string[]; city: string }, max = Infinity, first?: string | null): string {
  const own = cityKeysOf(sp)
  // The city the visitor is looking at leads: "Tashkent +3" on the Tashkent page.
  const keys = first && own.includes(first) ? [first, ...own.filter(k => k !== first)] : own
  if (!keys.length) return sp.city
  const names = keys.map(cityName)
  return names.length > max ? `${names.slice(0, max).join(', ')} +${names.length - max}` : names.join(', ')
}

/** Every spelling of a listing's cities, so search finds "Samarkand" however it is typed. */
export function citySearchText(sp: { cities?: string[]; city: string }): string {
  const keys = cityKeysOf(sp)
  return [sp.city, ...keys.flatMap(k => {
    const c = CITIES.find(x => x.key === k)
    return c ? [c.ru, c.uz, c.en, ...(c.aliases ?? [])] : []
  })].join(' ')
}
