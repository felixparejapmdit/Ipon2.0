/** Public, pre-rendered pages (docs/04, docs/13). Each has one search intent, a unique title and description. */
export interface PageMeta {
  readonly path: string
  /** Short name for navigation and breadcrumbs. */
  readonly name: string
  readonly title: string
  readonly description: string
  readonly section: 'home' | 'tools' | 'info'
}

export const PAGES: readonly PageMeta[] = [
  {
    path: '/',
    name: 'Home',
    section: 'home',
    title: 'IPON — PSE Portfolio & Dividend Tracker for Filipinos',
    description: 'Track your PSE trades, dividends and net worth privately on your device. IPON works out fees, the stock transaction tax and dividend tax for you.',
  },
  {
    path: '/tools/',
    name: 'Calculators',
    section: 'tools',
    title: 'Philippine Stock Market Calculators (Free) | IPON',
    description: 'Free calculators for PSE investors: profit after fees, average cost, dividends, trading fees, break-even price, passive income and REIT income.',
  },
  {
    path: '/tools/stock-calculator/',
    name: 'Stock profit',
    section: 'tools',
    title: 'PSE Stock Profit Calculator After Fees and Tax | IPON',
    description: 'Work out your profit on a PSE trade after broker commission, VAT, PSE and SCCP fees and the stock transaction tax. Free, with the full breakdown.',
  },
  {
    path: '/tools/average-cost/',
    name: 'Average cost',
    section: 'tools',
    title: 'Stock Average Cost Calculator for PSE Investors | IPON',
    description: 'Find your average cost per share across several PSE buys, with commission, VAT and exchange fees included. See your true cost before you buy more.',
  },
  {
    path: '/tools/dividend-calculator/',
    name: 'Dividend',
    section: 'tools',
    title: 'PSE Dividend Calculator With 10% Final Tax | IPON',
    description: 'Calculate a cash dividend from PSE shares before and after the 10% final tax, plus the dividend yield at the price you paid or see today. Free.',
  },
  {
    path: '/tools/trading-fees/',
    name: 'Trading fees',
    section: 'tools',
    title: 'PSE Trading Fees Calculator: Commission, VAT, Tax | IPON',
    description: 'See every charge on a PSE buy or sell: broker commission, 12% VAT, PSE and SCCP fees and the stock transaction tax, with rates and their sources.',
  },
  {
    path: '/tools/break-even/',
    name: 'Break-even price',
    section: 'tools',
    title: 'Break-Even Selling Price Calculator for PSE Stocks | IPON',
    description: 'Find the selling price that gets back everything you paid for a PSE stock, after charges on both the buy and the sell, minimum commission included.',
  },
  {
    path: '/tools/passive-income/',
    name: 'Passive income',
    section: 'tools',
    title: 'Passive Income Calculator: Dividends in Pesos | IPON',
    description: 'How much capital does a monthly dividend income need after the 10% final tax, and what does your portfolio pay each month? Work it out for free.',
  },
  {
    path: '/tools/reit-calculator/',
    name: 'REIT income',
    section: 'tools',
    title: 'Philippine REIT Dividend Income Calculator | IPON',
    description: 'See how many REIT shares an amount buys after charges and what they pay a year and a month after tax, at the dividend per share you enter.',
  },
  {
    path: '/demo/',
    name: 'Demo',
    section: 'info',
    title: 'Try IPON Free: Demo PSE Portfolio, No Sign-up | IPON',
    description: 'Explore IPON with a fictional PSE portfolio: holdings, dividends, health score and what-if scenarios. No sign-up, and your own data stays separate.',
  },
  {
    path: '/trust/',
    name: 'Trust center',
    section: 'info',
    title: 'Trust Center: Data, Methods and Sources | IPON',
    description: 'Where IPON keeps your records, how every number is calculated, and the tax and fee rates it uses, with their sources and effective dates.',
  },
  {
    path: '/pricing/',
    name: 'Pricing',
    section: 'info',
    title: 'IPON Pricing: Free and Pro Plans for PSE Investors | IPON',
    description: 'IPON is free to use while it is tested. See what stays free, what the planned Pro plan adds, its proposed prices and how your records stay yours.',
  },
  {
    path: '/roadmap/',
    name: 'Roadmap',
    section: 'info',
    title: 'IPON Roadmap: What We Are Building Next | IPON',
    description: 'See what IPON is preparing for launch and the features being considered after it. No promised dates: priorities follow what testers tell us.',
  },
  {
    path: '/changelog/',
    name: 'What’s new',
    section: 'info',
    title: 'What’s New in IPON: Changelog and Release Notes | IPON',
    description: 'Every notable change to IPON, from the rebuilt private app and dividend tools to sync, imports and free calculators for PSE investors.',
  },
  {
    path: '/privacy/',
    name: 'Privacy',
    section: 'info',
    title: 'Privacy: How IPON Handles Your Records | IPON',
    description: 'Your records stay on your device unless you turn on sync, which keeps them in your own account. IPON does not sell data or show ads in the app.',
  },
  {
    path: '/disclaimer/',
    name: 'Disclaimer',
    section: 'info',
    title: 'Disclaimer: A Tracking Tool, Not Advice | IPON',
    description: 'IPON is a tracking and calculation tool, not a broker or adviser. Results are estimates to check against your broker’s confirmations and the BIR.',
  },
]

export const TOOLS = PAGES.filter((page) => page.section === 'tools' && page.path !== '/tools/')

/** The page for a path; unknown paths fall back to home so the client never renders nothing. */
export function pageFor(path: string): PageMeta {
  const normalized = path.endsWith('/') ? path : `${path}/`
  return PAGES.find((page) => page.path === normalized) ?? (PAGES[0] as PageMeta)
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Structured data that matches what the page shows (docs/13). */
export function structuredData(page: PageMeta, site: string): readonly object[] {
  const data: object[] = []
  if (page.path === '/') {
    data.push({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'IPON',
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      description: page.description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PHP' },
    })
  }
  if (page.section === 'tools' && page.path !== '/tools/') {
    data.push({ '@context': 'https://schema.org', '@type': 'WebApplication', name: `${page.name} calculator`, applicationCategory: 'FinanceApplication', operatingSystem: 'Web', description: page.description, offers: { '@type': 'Offer', price: '0', priceCurrency: 'PHP' } })
  }
  if (site !== '' && page.path !== '/') {
    const trail = [PAGES[0] as PageMeta, ...(page.section === 'tools' && page.path !== '/tools/' ? [pageFor('/tools/')] : []), page]
    data.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: trail.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: `${site}${item.path}` })),
    })
  }
  return data
}

/** Head tags for a page. Canonical and social URLs need the public address (SITE_URL), so they are left out without it. */
export function headTags(page: PageMeta, site: string, extra: readonly object[] = []): string {
  const url = `${site}${page.path}`
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    site !== '' && `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="IPON" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    site !== '' && `<meta property="og:url" content="${escapeHtml(url)}" />`,
    site !== '' && `<meta property="og:image" content="${escapeHtml(`${site}/og.png`)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...[...structuredData(page, site), ...extra].map((item) => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`),
  ]
    .filter((tag): tag is string => typeof tag === 'string')
    .join('\n    ')
}

export function sitemap(site: string, lastmod: string): string {
  const urls = PAGES.map((page) => `  <url><loc>${escapeHtml(`${site}${page.path}`)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

/** The private app stays crawlable so search engines can see its noindex tag. */
export function robots(site: string): string {
  return `User-agent: *\nAllow: /\n${site !== '' ? `Sitemap: ${site}/sitemap.xml\n` : ''}`
}
