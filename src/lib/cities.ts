import { getLang } from '../i18n'

/** Cities a specialist can work in. Keys are stored on listings; names are shown per language. */
export interface City { key: string; ru: string; uz: string; en: string; aliases?: string[] }

export const CITIES: City[] = [
  { key: 'online', ru: 'Онлайн', uz: 'Onlayn', en: 'Online', aliases: ['удаленно', 'удалённо', 'remote', 'masofaviy'] },
  { key: 'tashkent', ru: 'Ташкент', uz: 'Toshkent', en: 'Tashkent' },
  { key: 'samarkand', ru: 'Самарканд', uz: 'Samarqand', en: 'Samarkand' },
  { key: 'bukhara', ru: 'Бухара', uz: 'Buxoro', en: 'Bukhara' },
  { key: 'andijan', ru: 'Андижан', uz: 'Andijon', en: 'Andijan' },
  { key: 'namangan', ru: 'Наманган', uz: 'Namangan', en: 'Namangan' },
  { key: 'fergana', ru: 'Фергана', uz: "Farg'ona", en: 'Fergana' },
  { key: 'kokand', ru: 'Коканд', uz: "Qo'qon", en: 'Kokand' },
  { key: 'margilan', ru: 'Маргилан', uz: "Marg'ilon", en: 'Margilan' },
  { key: 'nukus', ru: 'Нукус', uz: 'Nukus', en: 'Nukus' },
  { key: 'urgench', ru: 'Ургенч', uz: 'Urganch', en: 'Urgench' },
  { key: 'khiva', ru: 'Хива', uz: 'Xiva', en: 'Khiva' },
  { key: 'karshi', ru: 'Карши', uz: 'Qarshi', en: 'Karshi' },
  { key: 'termez', ru: 'Термез', uz: 'Termiz', en: 'Termez' },
  { key: 'navoi', ru: 'Навои', uz: 'Navoiy', en: 'Navoi' },
  { key: 'jizzakh', ru: 'Джизак', uz: 'Jizzax', en: 'Jizzakh' },
  { key: 'gulistan', ru: 'Гулистан', uz: 'Guliston', en: 'Gulistan' },
  { key: 'chirchik', ru: 'Чирчик', uz: 'Chirchiq', en: 'Chirchik' },
]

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

/** The cities of a listing as keys, reading older free-text listings too. */
export function cityKeysOf(sp: { cities?: string[]; city: string }): string[] {
  if (sp.cities && sp.cities.length) return sp.cities
  return sp.city
    .split(/[\/,;]+/)
    .map(part => cityKeyFor(part.trim()))
    .filter((k): k is string => !!k)
}

/** Text to show for a listing's cities. `max` shortens long lists to "Tashkent +2". */
export function citiesLabel(sp: { cities?: string[]; city: string }, max = Infinity): string {
  const keys = cityKeysOf(sp)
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
