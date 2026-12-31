// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import RunelitePluginView from '@/views/RunelitePluginView.vue'
import { RUNELITE_PLUGIN } from '@/data/runelitePlugin'

const track = vi.fn()
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ ready: { value: true }, loggedIn: { value: false } }) }))
vi.mock('@/api/newsletter', () => ({ newsletterApi: { subscribe: vi.fn() } }))

const mountIt = async () => {
  const stub = { template: '<i />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: RunelitePluginView }, { path: '/privacy', name: 'privacy', component: stub }, { path: '/quests', name: 'quests', component: stub }, { path: '/account', name: 'account', component: stub }, { path: '/release-notes', name: 'releaseNotes', component: stub }],
  })
  router.push('/')
  await router.isReady()
  return mount(RunelitePluginView, { global: { plugins: [router] } })
}

describe('the RuneLite plugin page', () => {
  it('has one h1 and a coming soon badge', async () => {
    const w = await mountIt()
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.find('h1').text()).toBe(RUNELITE_PLUGIN.h1)
    expect(w.find('.rlp-badge').text()).toBe('Coming soon')
  })

  it('lists what it will do, how it will work, what it sends and the questions', async () => {
    const w = await mountIt()
    expect(w.findAll('.rlp-show')).toHaveLength(5)
    expect(w.findAll('.rlp-show .rlp-vis')).toHaveLength(5)
    expect(w.find('.rlp-names').text()).toContain('newname')
    expect(w.find('.rlp-chat').text()).toContain('::tickgains claim')
    expect(w.findAll('.rlp-steps li')).toHaveLength(3)
    expect(w.findAll('.rlp-yes li')).toHaveLength(RUNELITE_PLUGIN.private.sends.length)
    expect(w.findAll('.rlp-no li')).toHaveLength(RUNELITE_PLUGIN.private.never.length)
    expect(w.findAll('.rlp-faq details')).toHaveLength(RUNELITE_PLUGIN.faq.length)
  })

  it('offers an email signup to a visitor who is not signed in', async () => {
    const w = await mountIt()
    expect(w.find('#rlp-notify form.signup').exists()).toBe(true)
  })

  it('is as wide as the rest of the site: it sets no width of its own', () => {
    const css = readFileSync(path.resolve(process.cwd(), 'src/assets/css/runelite-page.css'), 'utf-8')
    expect(css).not.toMatch(/\.rlp\s*\{[^}]*(max-width|width:\s*min)/)
  })

  it('only loads pictures from this site', async () => {
    const w = await mountIt()
    for (const img of w.findAll('img')) expect(img.attributes('src')).toMatch(/^(\/icons\/skills\/|(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)?\/(api\/)?images\/)/)
  })
})
