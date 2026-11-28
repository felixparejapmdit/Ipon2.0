import { describe, expect, it } from 'vitest'
import { PAGES, TOOLS, headTags, pageFor, robots, sitemap, structuredData } from '../../src/public/pages'

describe('public pages (docs/13)', () => {
  it('gives every page one path, a unique title and description of search-friendly length', () => {
    expect(new Set(PAGES.map((p) => p.path)).size).toBe(PAGES.length)
    expect(new Set(PAGES.map((p) => p.title)).size).toBe(PAGES.length)
    expect(new Set(PAGES.map((p) => p.description)).size).toBe(PAGES.length)
    for (const page of PAGES) {
      expect(page.path).toMatch(/^\/([a-z-]+\/)*$/)
      expect(page.title.length).toBeGreaterThanOrEqual(40)
      expect(page.title.length).toBeLessThanOrEqual(60)
      expect(page.description.length).toBeGreaterThanOrEqual(120)
      expect(page.description.length).toBeLessThanOrEqual(160)
    }
    expect(TOOLS).toHaveLength(7)
  })

  it('finds pages with or without the trailing slash and falls back to home', () => {
    expect(pageFor('/tools/break-even').path).toBe('/tools/break-even/')
    expect(pageFor('/nope/').path).toBe('/')
  })

  it('adds canonical and social URLs only when the public address is known', () => {
    const page = pageFor('/tools/trading-fees/')
    expect(headTags(page, '')).not.toContain('canonical')
    const tags = headTags(page, 'https://ipon.example')
    expect(tags).toContain('<link rel="canonical" href="https://ipon.example/tools/trading-fees/" />')
    expect(tags).toContain('og:image')
  })

  it('escapes text and keeps structured data parseable', () => {
    const tags = headTags({ ...pageFor('/'), title: 'A <b> & "c"' }, '')
    expect(tags).toContain('<title>A &lt;b&gt; &amp; &quot;c&quot;</title>')
    const breadcrumb = structuredData(pageFor('/tools/dividend-calculator/'), 'https://ipon.example').at(-1) as { itemListElement: { item: string }[] }
    expect(breadcrumb.itemListElement.map((i) => i.item)).toEqual(['https://ipon.example/', 'https://ipon.example/tools/', 'https://ipon.example/tools/dividend-calculator/'])
  })

  it('lists every page in the sitemap and points robots at it', () => {
    const xml = sitemap('https://ipon.example', '2026-11-29')
    for (const page of PAGES) expect(xml).toContain(`<loc>https://ipon.example${page.path}</loc>`)
    expect(robots('https://ipon.example')).toBe('User-agent: *\nAllow: /\nSitemap: https://ipon.example/sitemap.xml\n')
    expect(robots('')).toBe('User-agent: *\nAllow: /\n')
  })
})
