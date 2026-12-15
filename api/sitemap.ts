// sitemap.xml for search engines: the home page, every category and category + city that has listings, and every
// approved, published listing. Built from the database, so new listings appear within ten minutes.
import { CITIES } from '../src/lib/cityList'

export const config = { runtime: 'edge' }

const SITE = 'https://whaleapp.uz'

// Built-in addresses: used only if the categories table can't be read.
const FALLBACK: Record<string, string> = {
  video: 'videograf', mobile: 'mobilograf', smm: 'smm', target: 'targetolog', content: 'kontent-meyker',
  blogger: 'bloger', photo: 'fotograf', prog: 'programmist', web: 'veb-razrabotchik', design: 'dizayner',
  model: 'model', marketer: 'marketolog', brand: 'lichnyy-brend',
}

async function get<T>(base: string, key: string, path: string): Promise<T[]> {
  try {
    const res = await fetch(`${base}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(4000),
    })
    return res.ok ? ((await res.json()) as T[]) : []
  } catch {
    return []
  }
}

export default async function handler(): Promise<Response> {
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  // An empty sitemap (home page only) is better than an error page.
  const [rows, cats] = base && key
    ? await Promise.all([
      get<{ id: string; category_key: string; extra_categories?: string[]; cities?: string[] }>(base, key, 'specialists?select=id,category_key,extra_categories,cities&approved=eq.true&published=eq.true&limit=5000'),
      get<{ key: string; slug: string; active: boolean }>(base, key, 'categories?select=key,slug,active'),
    ])
    : [[], []]
  const slugByKey: Record<string, string> = cats.length
    ? Object.fromEntries(cats.filter(c => c.active).map(c => [c.key, c.slug]))
    : FALLBACK

  const categories = [...new Set(rows.flatMap(r => [r.category_key, ...(r.extra_categories ?? [])]).map(k => slugByKey[k]).filter(Boolean))]
  const known = new Set(CITIES.map(c => c.key))
  const cityPages = [...new Set(rows.flatMap(r =>
    [r.category_key, ...(r.extra_categories ?? [])].map(k => slugByKey[k]).filter(Boolean)
      .flatMap(slug => (r.cities ?? []).filter(c => known.has(c)).map(c => `${slug}-${c}`))))]
  const urls = [
    `${SITE}/`,
    ...categories.map(slug => `${SITE}/${slug}`),
    ...cityPages.map(path => `${SITE}/${path}`),
    ...rows.map(r => `${SITE}/specialist/${encodeURIComponent(r.id)}`),
  ]
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')
    + '\n</urlset>\n'

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' },
  })
}
