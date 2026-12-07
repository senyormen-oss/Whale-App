import { SITE_URL } from './routes'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/**
 * Keeps the page title, description, canonical address and link-preview tags in step with the
 * screen being shown. Listing pages also get these from the server (api/page.ts) for crawlers and
 * messengers that do not run JavaScript; this keeps them right after in-app navigation.
 */
export function setPageMeta({ title, description, path, image }: { title: string; description: string; path: string; image?: string }) {
  const url = SITE_URL + path
  document.title = title
  setMeta('name', 'description', description)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:site_name', 'Whale')
  if (image) setMeta('property', 'og:image', image)

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }
  canonical.href = url
}

/** Private screens (bookings, chats, profile) must not be indexed. */
export function setNoIndex(noindex: boolean) {
  setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
}

/** Short plain-text description from free text, for meta tags. */
export function clip(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? flat.slice(0, max - 1).trimEnd() + '…' : flat
}
