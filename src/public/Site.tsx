import { useEffect } from 'react'
import { Logo } from '../components/logo'
import { LinkButton, cn } from '../components/ui'
import { Home } from './Home'
import { Changelog, Demo, Disclaimer, Pricing, Privacy, Roadmap, Trust } from './info'
import { pageFor, TOOLS, type PageMeta } from './pages'
import { APP_URL, DEMO_URL } from './shared'
import { ToolPage, ToolsIndex } from './tools'

/** `display` is passed by each link: classes are not merged, so a base `inline-flex` would override `hidden`. */
function NavLink({ href, label, active, display }: { readonly href: string; readonly label: string; readonly active: boolean; readonly display: string }) {
  return (
    <a href={href} aria-current={active ? 'page' : undefined} className={cn('min-h-11 items-center rounded-xl px-3 text-[15px] font-medium transition hover:bg-surface-2 hover:text-ink', active ? 'text-ink' : 'text-muted', display)}>
      {label}
    </a>
  )
}

function Header({ page }: { readonly page: PageMeta }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:px-6">
        <a href="/" aria-label="IPON home" className="mr-auto inline-flex min-h-11 items-center">
          <Logo compact />
        </a>
        <nav aria-label="Main" className="flex items-center">
          <NavLink href="/tools/" label="Calculators" active={page.section === 'tools'} display="inline-flex max-[359px]:hidden" />
          <NavLink href="/demo/" label="Demo" active={page.path === '/demo/'} display="hidden sm:inline-flex" />
          <NavLink href="/trust/" label="Trust" active={page.path === '/trust/'} display="hidden md:inline-flex" />
        </nav>
        <LinkButton variant="primary" href={APP_URL} className="ml-1 min-h-10 px-3.5 text-sm">
          Open IPON
        </LinkButton>
      </div>
    </header>
  )
}

function FooterLinks({ title, links }: { readonly title: string; readonly links: readonly (readonly [string, string])[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <a href={href} className="inline-flex min-h-9 items-center text-[15px] text-muted transition hover:text-ink">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted">A private tracker for PSE investors: trades, dividends and net worth, worked out the way brokers charge.</p>
        </div>
        <FooterLinks
          title="Product"
          links={[
            [APP_URL, 'Open IPON'],
            [DEMO_URL, 'Try the demo'],
            ['/tools/', 'All calculators'],
            ['/pricing/', 'Pricing'],
            ['/roadmap/', 'Roadmap'],
            ['/changelog/', 'What’s new'],
          ]}
        />
        <FooterLinks title="Calculators" links={TOOLS.map((tool) => [tool.path, tool.name] as const)} />
        <FooterLinks
          title="Trust"
          links={[
            ['/trust/', 'Trust center'],
            ['/privacy/', 'Privacy'],
            ['/disclaimer/', 'Disclaimer'],
          ]}
        />
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs leading-relaxed text-subtle sm:px-6">
          IPON is a tracking and calculation tool. It is not a broker and does not give investment, tax or legal advice. © {__IPON_BUILD_DATE__.slice(0, 4)} IPON.
        </p>
      </div>
    </footer>
  )
}

function Content({ page }: { readonly page: PageMeta }) {
  if (page.path === '/') return <Home />
  if (page.path === '/tools/') return <ToolsIndex />
  if (page.section === 'tools') return <ToolPage page={page} />
  if (page.path === '/demo/') return <Demo />
  if (page.path === '/trust/') return <Trust />
  if (page.path === '/privacy/') return <Privacy />
  if (page.path === '/roadmap/') return <Roadmap />
  if (page.path === '/pricing/') return <Pricing />
  if (page.path === '/changelog/') return <Changelog />
  return <Disclaimer />
}

/** The public site: the same markup is pre-rendered at build time and hydrated in the browser. */
export function Site({ path }: { readonly path: string }) {
  const page = pageFor(path)
  // Pre-rendered pages already carry their title; this covers the dev server.
  useEffect(() => {
    document.title = page.title
  }, [page.title])
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-gold px-4 py-2 font-semibold text-on-gold focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
        Skip to content
      </a>
      <Header page={page} />
      <main id="main">
        <Content page={page} />
      </main>
      <Footer />
    </>
  )
}
