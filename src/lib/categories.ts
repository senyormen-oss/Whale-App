import { useSyncExternalStore } from 'react'
import {
  Video, Smartphone, BarChart3, Target, PenSquare, Newspaper, Camera, Code2, Globe, Palette, Shirt,
  Megaphone, Crown, Sparkles, Music, Mic, Film, Brush, Scissors, Briefcase, Heart, Users, Plane,
  Utensils, Dumbbell, GraduationCap, Building2, ShoppingBag, Gamepad2, Lightbulb,
} from 'lucide-react'
import type { IconType } from '../icons'
import { supabase } from './supabaseClient'
import { getLang } from '../i18n'

/** A category as the app uses it. `key` is stored on listings, `slug` is its web address. */
export interface Category {
  key: string
  slug: string
  names: { en: string; ru: string; uz: string }
  icon: string
  color: string
  sort: number
  active: boolean
}

/** Icons an admin can pick for a category. */
export const CATEGORY_ICON_CHOICES: Record<string, IconType> = {
  video: Video, smartphone: Smartphone, chart: BarChart3, target: Target, pen: PenSquare,
  newspaper: Newspaper, camera: Camera, code: Code2, globe: Globe, palette: Palette, shirt: Shirt,
  megaphone: Megaphone, crown: Crown, sparkles: Sparkles, music: Music, mic: Mic, film: Film,
  brush: Brush, scissors: Scissors, briefcase: Briefcase, heart: Heart, users: Users, plane: Plane,
  food: Utensils, sport: Dumbbell, education: GraduationCap, building: Building2, shop: ShoppingBag,
  game: Gamepad2, idea: Lightbulb,
}

/** The categories the app shipped with: used until the database answers, and if it can't. */
const BUILT_IN: Category[] = [
  ['video', 'videograf', 'Videographer', 'Видеограф', 'Videograf', 'video', '#E64D4D'],
  ['mobile', 'mobilograf', 'Mobilographer', 'Мобилограф', 'Mobilograf', 'smartphone', '#E6844D'],
  ['smm', 'smm', 'SMM', 'SMM', 'SMM', 'chart', '#E6C94D'],
  ['target', 'targetolog', 'Targeting', 'Таргетолог', 'Targetolog', 'target', '#4DE6A0'],
  ['content', 'kontent-meyker', 'Content Creator', 'Контент-мейкер', 'Kontent-meyker', 'pen', '#4DB5E6'],
  ['blogger', 'bloger', 'Blogger', 'Блогер', 'Blogger', 'newspaper', '#844DE6'],
  ['photo', 'fotograf', 'Photographer', 'Фотограф', 'Fotograf', 'camera', '#E64DA8'],
  ['prog', 'programmist', 'Programmer', 'Программист', 'Dasturchi', 'code', '#4D84E6'],
  ['fullstack', 'fullstack-razrabotchik', 'Full-stack Developer', 'Full-stack разработчик', 'Full-stack dasturchi', 'code', '#4D84E6'],
  ['ai', 'ai-inzhener', 'AI Engineer', 'AI-инженер', 'AI muhandis', 'idea', '#844DE6'],
  ['web', 'veb-razrabotchik', 'Web Developer', 'Веб-разработчик', 'Veb-dasturchi', 'globe', '#0ABAB5'],
  ['design', 'dizayner', 'Designer', 'Дизайнер', 'Dizayner', 'palette', '#C94DE6'],
  ['model', 'model', 'Model', 'Модель', 'Model', 'shirt', '#E6A44D'],
  ['marketer', 'marketolog', 'Marketer', 'Маркетолог', 'Marketolog', 'megaphone', '#F0647D'],
  ['brand', 'lichnyy-brend', 'Personal Brand', 'Личный бренд', 'Shaxsiy brend', 'crown', '#7C8CFF'],
].map(([key, slug, en, ru, uz, icon, color], i) => ({ key, slug, names: { en, ru, uz }, icon, color, sort: (i + 1) * 10, active: true }))

const CACHE_KEY = 'whale.categories.v1'

interface Row {
  key: string; slug: string; name_en: string; name_ru: string; name_uz: string
  icon: string; color: string; sort: number; active: boolean
}

function fromRow(r: Row): Category {
  return { key: r.key, slug: r.slug, names: { en: r.name_en, ru: r.name_ru, uz: r.name_uz }, icon: r.icon, color: r.color, sort: r.sort, active: r.active }
}

function readCache(): Category[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    const list = raw ? (JSON.parse(raw) as Category[]) : null
    return Array.isArray(list) && list.length ? list : null
  } catch {
    return null
  }
}

let all: Category[] = readCache() ?? BUILT_IN
const listeners = new Set<() => void>()

function setAll(next: Category[]) {
  all = [...next].sort((a, b) => a.sort - b.sort || a.key.localeCompare(b.key))
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(all)) } catch { /* private mode: fine */ }
  listeners.forEach(l => l())
}

/** Fetches the current list from the database. Safe to call again after an admin edit. */
export async function loadCategories(): Promise<void> {
  const { data, error } = await supabase
    .from('categories')
    .select('key, slug, name_en, name_ru, name_uz, icon, color, sort, active')
  // No table yet (migration not run) or offline: keep what we have.
  if (error || !data || data.length === 0) return
  setAll((data as Row[]).map(fromRow))
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

/** Every category, hidden ones included (admin and existing listings need them). */
export function allCategories(): Category[] {
  return all
}

/** Categories shown to visitors, in the admin's order. */
export function activeCategories(): Category[] {
  return all.filter(c => c.active)
}

/** Re-renders the component when an admin changes the list. */
export function useCategories(): Category[] {
  return useSyncExternalStore(subscribe, () => all, () => all)
}

export function findCategory(key: string | null | undefined): Category | undefined {
  return key ? all.find(c => c.key === key) : undefined
}

export function categoryName(key: string): string {
  const cat = findCategory(key)
  if (!cat) return key
  const lang = getLang()
  return cat.names[lang as 'en' | 'ru' | 'uz'] || cat.names.en
}

export function categoryIcon(key: string): IconType {
  return CATEGORY_ICON_CHOICES[findCategory(key)?.icon ?? ''] ?? Sparkles
}

export function categoryColor(key: string): string {
  return findCategory(key)?.color ?? '#0ABAB5'
}

export function slugForCategory(key: string): string | undefined {
  return findCategory(key)?.slug
}

export function categoryForSlug(slug: string): string | undefined {
  return all.find(c => c.slug === slug)?.key
}

// Admin actions. Row-level security lets only admins through.

export interface CategoryInput {
  key: string; slug: string; names: { en: string; ru: string; uz: string }
  icon: string; color: string; sort: number; active: boolean
}

function toRow(c: CategoryInput): Row {
  return {
    key: c.key, slug: c.slug, name_en: c.names.en.trim(), name_ru: c.names.ru.trim(), name_uz: c.names.uz.trim(),
    icon: c.icon, color: c.color, sort: c.sort, active: c.active,
  }
}

export async function saveCategory(c: CategoryInput, isNew: boolean): Promise<string | null> {
  const row = toRow(c)
  const { error } = isNew
    ? await supabase.from('categories').insert(row)
    : await supabase.from('categories').update(row).eq('key', c.key)
  if (error) return error.code === '23505' ? 'duplicate' : error.message
  await loadCategories()
  return null
}

export async function deleteCategory(key: string): Promise<string | null> {
  const { error } = await supabase.from('categories').delete().eq('key', key)
  if (error) return error.code === '23503' || /in use/i.test(error.message) ? 'in_use' : error.message
  await loadCategories()
  return null
}

/** Moves a category one place up or down by swapping sort numbers with its neighbour. */
export async function moveCategory(key: string, direction: -1 | 1): Promise<string | null> {
  const list = all
  const i = list.findIndex(c => c.key === key)
  const j = i + direction
  if (i < 0 || j < 0 || j >= list.length) return null
  const a = list[i], b = list[j]
  const sortA = a.sort === b.sort ? b.sort + direction : b.sort
  const r1 = await supabase.from('categories').update({ sort: sortA }).eq('key', a.key)
  const r2 = await supabase.from('categories').update({ sort: a.sort }).eq('key', b.key)
  const err = r1.error ?? r2.error
  await loadCategories()
  return err ? err.message : null
}

/** Latin web address from a Russian or Uzbek name: "Видеограф" -> "videograf". */
export function slugify(text: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
    н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
  }
  return text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, ch => map[ch] ?? '')
    .replace(/[`'’ʻʼ‘]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}
