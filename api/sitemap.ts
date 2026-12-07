// sitemap.xml for search engines: the home page, every category that has listings, and every
// approved, published listing. Built from the database, so new listings appear within ten minutes.
export const config = { runtime: 'edge' }

const SITE = 'https://whaleapp.uz'

const SLUG_BY_KEY: Record<string, string> = {
  video: 'videograf', mobile: 'mobilograf', smm: 'smm', target: 'targetolog', content: 'kontent-meyker',
  blogger: 'bloger', photo: 'fotograf', prog: 'programmist', web: 'veb-razrabotchik', design: 'dizayner',
  model: 'model', marketer: 'marketolog', brand: 'lichnyy-brend',
}

export default async function handler(): Promise<Response> {
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  let rows: { id: string; category_key: string }[] = []
  if (base && key) {
    try {
      const res = await fetch(`${base}/rest/v1/specialists?select=id,category_key&approved=eq.true&published=eq.true&limit=5000`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(4000),
      })
      if (res.ok) rows = await res.json()
    } catch {
      // An empty sitemap (home page only) is better than an error page.
    }
  }

  const categories = [...new Set(rows.map(r => SLUG_BY_KEY[r.category_key]).filter(Boolean))]
  const urls = [
    `${SITE}/`,
    ...categories.map(slug => `${SITE}/${slug}`),
    ...rows.map(r => `${SITE}/specialist/${encodeURIComponent(r.id)}`),
  ]
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')
    + '\n</urlset>\n'

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' },
  })
}
