// Serves the app shell for listing and category pages with their own title, description,
// canonical address, link-preview tags and a plain-text summary. Google runs the app's JavaScript,
// but Yandex, Telegram, WhatsApp and Instagram previews read only this first HTML response.
import { CITIES, splitCitySlug } from '../src/lib/cityList'

export const config = { runtime: 'edge' }

const SITE = 'https://whaleapp.uz'

// Built-in categories: used only if the categories table can't be read.
const FALLBACK: Category[] = [
  ['video', 'videograf', 'Видеограф'], ['mobile', 'mobilograf', 'Мобилограф'], ['smm', 'smm', 'SMM'],
  ['target', 'targetolog', 'Таргетолог'], ['content', 'kontent-meyker', 'Контент-мейкер'], ['blogger', 'bloger', 'Блогер'],
  ['photo', 'fotograf', 'Фотограф'], ['prog', 'programmist', 'Программист'], ['web', 'veb-razrabotchik', 'Веб-разработчик'],
  ['design', 'dizayner', 'Дизайнер'], ['model', 'model', 'Модель'], ['marketer', 'marketolog', 'Маркетолог'],
  ['brand', 'lichnyy-brend', 'Личный бренд'],
].map(([key, slug, name_ru]) => ({ key, slug, name_ru, active: true }))

type Category = { key: string; slug: string; name_ru: string; active: boolean }

/** Categories as admins manage them in the database. */
async function loadCategories(): Promise<Category[]> {
  const rows = await query<Category>('categories?select=key,slug,name_ru,active')
  return rows.length ? rows : FALLBACK
}

/** "SMM" alone reads oddly in a title; everything else is used as the admin wrote it. */
function seoName(c: Category | undefined): string {
  if (!c) return 'Специалист'
  return c.name_ru === 'SMM' ? 'SMM-специалист' : c.name_ru
}

type Row = { id: string; name: string; category_key: string; city: string; cities: string[] | null; bio: string | null; avatar: string | null; cover: string | null }

/** "Ташкент, Самарканд": from the city list, or the typed text of older listings. */
function cityText(r: Row, max = 3): string {
  const names = CITIES.filter(c => r.cities?.includes(c.key)).sort((a, b) => r.cities!.indexOf(a.key) - r.cities!.indexOf(b.key)).map(c => c.ru)
  return names.slice(0, max).join(', ') || r.city
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function clip(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? flat.slice(0, max - 1).trimEnd() + '…' : flat
}

async function query<T = Row>(path: string): Promise<T[]> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return []
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(3000),
    })
    return res.ok ? ((await res.json()) as T[]) : []
  } catch {
    return []
  }
}

const COLUMNS = 'select=id,name,category_key,city,cities,bio,avatar,cover&approved=eq.true&published=eq.true'

function render(shell: string, page: { title: string; description: string; path: string; image?: string | null; body: string; jsonLd?: unknown }): string {
  const url = SITE + page.path
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Whale">`,
    `<meta property="og:locale" content="ru_RU">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    page.image ? `<meta property="og:image" content="${esc(page.image)}">` : '',
    page.image ? `<meta name="twitter:card" content="summary_large_image">` : '',
    page.jsonLd ? `<script type="application/ld+json">${JSON.stringify(page.jsonLd).replace(/</g, '\\u003c')}</script>` : '',
  ].filter(Boolean).join('\n    ')

  return shell
    // Drop the shell's generic tags; this page brings its own.
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+(?:name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace('</head>', `    ${tags}\n  </head>`)
    // The shell carries the home page's text for robots; other pages use their own.
    .replace(/<noscript id="home-about">[\s\S]*?<\/noscript>\s*/i, '')
    .replace('<div id="root"></div>', `<div id="root"></div>\n    <noscript>${page.body}</noscript>`)
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const kind = url.searchParams.get('kind')
  const shellRes = await fetch(new URL('/index.html', url.origin))
  const shell = await shellRes.text()
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' }

  if (kind === 'specialist') {
    const id = url.searchParams.get('id') ?? ''
    const [sp] = /^[\w-]{1,64}$/.test(id) ? await query(`specialists?id=eq.${id}&${COLUMNS}`) : []
    if (!sp) {
      const html = shell.replace('</head>', '  <meta name="robots" content="noindex">\n  </head>')
      return new Response(html, { status: 404, headers })
    }
    const cat = (await loadCategories()).find(c => c.key === sp.category_key)
    const slug = cat?.active ? cat.slug : undefined
    const category = seoName(cat)
    const path = `/specialist/${sp.id}`
    const where = cityText(sp, 2)
    const homeCity = CITIES.find(c => c.key === sp.cities?.[0])
    const title = `${sp.name} - ${category}, ${where} | Whale`
    const description = clip(`${category} ${sp.name}, ${where}. ${sp.bio ? sp.bio.trim().replace(/\.?$/, '. ') : ''}Портфолио, отзывы, цены и онлайн-бронирование в Whale.`)
    // Messengers do not show SVG previews (generated initials avatars are SVG).
    const image = [sp.cover, sp.avatar].find(u => u && !/\.svg(\?|$)|\/svg(\?|$)/i.test(u)) ?? null
    const body = `<h1>${esc(sp.name)} - ${esc(category)}, ${esc(where)}</h1><p>${esc(sp.bio ?? '')}</p>`
      + (slug ? `<p><a href="/${slug}">${esc(category)} в Узбекистане</a></p>` : '')
      + (slug && homeCity ? `<p><a href="/${slug}-${homeCity.key}">${esc(category)} ${homeCity.ruIn}</a></p>` : '')
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person', name: sp.name, jobTitle: category, url: SITE + path,
          ...(sp.avatar ? { image: sp.avatar } : {}),
          address: { '@type': 'PostalAddress', addressLocality: homeCity && homeCity.key !== 'online' ? homeCity.ru : sp.city, addressCountry: 'UZ' },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Whale', item: SITE + '/' },
            ...(slug ? [{ '@type': 'ListItem', position: 2, name: category, item: `${SITE}/${slug}` }] : []),
            { '@type': 'ListItem', position: slug ? 3 : 2, name: sp.name, item: SITE + path },
          ],
        },
      ],
    }
    return new Response(render(shell, { title, description, path, image, body, jsonLd }), { headers })
  }

  if (kind === 'category') {
    const slug = url.searchParams.get('slug') ?? ''
    const categories = (await loadCategories()).filter(c => c.active)
    // "/videograf", or "/videograf-tashkent" for one city.
    const split = splitCitySlug(slug)
    const whole = categories.find(c => c.slug === slug)
    const cat = whole ?? (split ? categories.find(c => c.slug === split.categorySlug) : undefined)
    const city = whole ? undefined : split?.city
    if (!cat) {
      const html = shell.replace('</head>', '  <meta name="robots" content="noindex">\n  </head>')
      return new Response(html, { status: 404, headers })
    }
    const name = seoName(cat)
    const all = await query(`specialists?or=(category_key.eq.${encodeURIComponent(cat.key)},extra_categories.cs.%7B${encodeURIComponent(cat.key)}%7D)&${COLUMNS}&order=rating.desc&limit=500`)
    const rows = (city ? all.filter(r => r.cities?.includes(city.key)) : all).slice(0, 100)
    const where = city ? city.ruIn : 'в Узбекистане'
    const title = `${name} ${where} - цены, портфолио и отзывы | Whale`
    const description = `${name} ${city ? city.ruIn : 'в Ташкенте и по Узбекистану'}: проверенные специалисты, портфолио, рейтинг и цены. Сравните и забронируйте онлайн в Whale.`
    // Links to the same profession elsewhere: only cities that have someone.
    const otherCities = CITIES.filter(c => c.key !== city?.key && all.some(r => r.cities?.includes(c.key)))
    const body = `<h1>${esc(name)} ${where}</h1><ul>`
      + rows.map(r => `<li><a href="/specialist/${esc(r.id)}">${esc(r.name)}, ${esc(cityText(r))}</a></li>`).join('')
      + '</ul>'
      + (city ? `<p><a href="/${cat.slug}">${esc(name)} в Узбекистане</a></p>` : '')
      + otherCities.map(c => `<p><a href="/${cat.slug}-${c.key}">${esc(name)} ${c.ruIn}</a></p>`).join('')
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Whale', item: SITE + '/' },
            { '@type': 'ListItem', position: 2, name, item: `${SITE}/${cat.slug}` },
            ...(city ? [{ '@type': 'ListItem', position: 3, name: city.ru, item: `${SITE}/${slug}` }] : []),
          ],
        },
        {
          '@type': 'ItemList', name: `${name} ${where}`,
          itemListElement: rows.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name, url: `${SITE}/specialist/${r.id}` })),
        },
      ],
    }
    let html = render(shell, { title, description, path: `/${slug}`, body, jsonLd })
    // An empty category or city has nothing for search engines yet.
    if (rows.length === 0) html = html.replace('</head>', '  <meta name="robots" content="noindex">\n  </head>')
    return new Response(html, { headers })
  }

  return new Response(shell, { headers })
}
