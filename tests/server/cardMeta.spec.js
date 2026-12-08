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
