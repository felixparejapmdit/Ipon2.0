import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { FAQ } from './Home'
import { PAGES, headTags, pageFor, robots, sitemap } from './pages'
import { Site } from './Site'

export { PAGES, robots, sitemap }

const FAQ_DATA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
}

/** One page as static HTML for the build's prerender step (vite.config.ts). */
export function render(path: string, site: string): { readonly head: string; readonly body: string } {
  const page = pageFor(path)
  return {
    head: headTags(page, site, page.path === '/' ? [FAQ_DATA] : []),
    body: renderToString(
      <StrictMode>
        <Site path={page.path} />
      </StrictMode>,
    ),
  }
}
