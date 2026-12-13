import { XMLParser } from 'fast-xml-parser'

/** Reads one RSS 2.0 / Atom / RSS 1.0 feed into { title, items: [{ title, url, summary, publishedAt }] }. */

const TIMEOUT_MS = 15_000
const MAX_BYTES = 2 * 1024 * 1024

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  htmlEntities: true,
  isArray: (name) => name === 'item' || name === 'entry' || name === 'link',
})

const text = (v) => (typeof v === 'string' ? v : typeof v?.['#text'] === 'string' ? v['#text'] : '')

const plain = (html, max) => {
  const s = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

function linkOf(entry) {
  const links = entry.link ?? []
  const pick = links.find((l) => typeof l === 'object' && (!l['@_rel'] || l['@_rel'] === 'alternate')) ?? links[0]
  return typeof pick === 'string' ? pick : pick?.['@_href'] ?? text(entry.guid)
}

function dateOf(entry) {
  const t = Date.parse(text(entry.pubDate) || text(entry.published) || text(entry.updated) || text(entry.date))
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

export async function fetchFeed(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml', 'User-Agent': 'TheCentral/1.0' },
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = await res.text()
  if (body.length > MAX_BYTES) throw new Error('feed is too large')

  const root = parser.parse(body)
  const channel = root.rss?.channel ?? root.feed ?? root.RDF
  if (!channel) throw new Error('not an RSS or Atom feed')
  const entries = channel.item ?? channel.entry ?? root.RDF?.item ?? []

  return {
    title: plain(text(root.RDF ? root.RDF.channel?.title : channel.title), 80),
    items: entries
      .map((e) => ({
        title: plain(text(e.title), 300),
        url: linkOf(e) || null,
        summary: plain(text(e.description) || text(e.summary) || text(e.content) || text(e.encoded), 500),
        publishedAt: dateOf(e),
      }))
      .filter((i) => i.title),
  }
}
