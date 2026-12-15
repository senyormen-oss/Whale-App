// Plain data with no app imports: the server pages in /api use this file too.

/** `key` is stored on listings and is also the city's part of an address: /videograf-tashkent. */
export interface City {
  key: string
  ru: string
  uz: string
  en: string
  /** "в Ташкенте": the form used in Russian page titles. */
  ruIn: string
  aliases?: string[]
}

export const CITIES: City[] = [
  { key: 'online', ru: 'Онлайн', uz: 'Onlayn', en: 'Online', ruIn: 'онлайн', aliases: ['удаленно', 'удалённо', 'remote', 'masofaviy'] },
  { key: 'tashkent', ru: 'Ташкент', uz: 'Toshkent', en: 'Tashkent', ruIn: 'в Ташкенте' },
  { key: 'samarkand', ru: 'Самарканд', uz: 'Samarqand', en: 'Samarkand', ruIn: 'в Самарканде' },
  { key: 'bukhara', ru: 'Бухара', uz: 'Buxoro', en: 'Bukhara', ruIn: 'в Бухаре' },
  { key: 'andijan', ru: 'Андижан', uz: 'Andijon', en: 'Andijan', ruIn: 'в Андижане' },
  { key: 'namangan', ru: 'Наманган', uz: 'Namangan', en: 'Namangan', ruIn: 'в Намангане' },
  { key: 'fergana', ru: 'Фергана', uz: "Farg'ona", en: 'Fergana', ruIn: 'в Фергане' },
  { key: 'kokand', ru: 'Коканд', uz: "Qo'qon", en: 'Kokand', ruIn: 'в Коканде' },
  { key: 'margilan', ru: 'Маргилан', uz: "Marg'ilon", en: 'Margilan', ruIn: 'в Маргилане' },
  { key: 'nukus', ru: 'Нукус', uz: 'Nukus', en: 'Nukus', ruIn: 'в Нукусе' },
  { key: 'urgench', ru: 'Ургенч', uz: 'Urganch', en: 'Urgench', ruIn: 'в Ургенче' },
  { key: 'khiva', ru: 'Хива', uz: 'Xiva', en: 'Khiva', ruIn: 'в Хиве' },
  { key: 'karshi', ru: 'Карши', uz: 'Qarshi', en: 'Karshi', ruIn: 'в Карши' },
  { key: 'termez', ru: 'Термез', uz: 'Termiz', en: 'Termez', ruIn: 'в Термезе' },
  { key: 'navoi', ru: 'Навои', uz: 'Navoiy', en: 'Navoi', ruIn: 'в Навои' },
  { key: 'jizzakh', ru: 'Джизак', uz: 'Jizzax', en: 'Jizzakh', ruIn: 'в Джизаке' },
  { key: 'gulistan', ru: 'Гулистан', uz: 'Guliston', en: 'Gulistan', ruIn: 'в Гулистане' },
  { key: 'chirchik', ru: 'Чирчик', uz: 'Chirchiq', en: 'Chirchik', ruIn: 'в Чирчике' },
]

/** Splits "veb-razrabotchik-tashkent" into the category's slug and the city. */
export function splitCitySlug(slug: string): { categorySlug: string; city: City } | null {
  const city = CITIES.find(c => slug.endsWith(`-${c.key}`))
  return city ? { categorySlug: slug.slice(0, -(city.key.length + 1)), city } : null
}
