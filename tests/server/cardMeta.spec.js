import { describe, it, expect } from 'vitest'
import { injectCardMeta } from '../../server/src/utils/cardMeta.js'

const template = '<html><head><title>x</title></head><body><div id="app"></div></body></html>'
const base = { title: 'T', description: 'D', imageUrl: 'https://x/i.png', pageUrl: 'https://x/p' }

describe('injectCardMeta preloadData', () => {
  it('starts the page\'s first data request with the HTML, sent with cookies like the page\'s own fetch', () => {
    const html = injectCardMeta(template, { ...base, preloadData: '/api/discover?slim=1&top=1' })
    expect(html).toContain('<link rel="preload" as="fetch" href="/api/discover?slim=1&amp;top=1" crossorigin="use-credentials"></head>')
  })

  it('adds nothing when there is nothing to preload', () => {
    expect(injectCardMeta(template, base)).not.toContain('rel="preload"')
  })
})

describe('injectCardMeta bodyHtml', () => {
  it('puts the page text for crawlers in a wrapper the page style keeps out of sight until the app starts', async () => {
    const html = injectCardMeta(template, { ...base, bodyHtml: '<main><h1>Hello</h1></main>' })
    expect(html).toContain('<div id="app"><div class="seo-prerender"><main><h1>Hello</h1></main></div></div>')
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    expect(readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')).toMatch(/\.seo-prerender\s*\{[^}]*position:\s*absolute/)
  })
})
