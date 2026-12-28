// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanImportView from '@/views/ClanImportView.vue'
import { CLAN_IMPORT } from '@/data/clanImport'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

const mountIt = async () => {
  const stub = { template: '<i />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: ClanImportView }, { path: '/clans', name: 'clans', component: stub }, { path: '/osrs-bingo', name: 'osrsBingo', component: stub }, { path: '/clan-wrapped', name: 'clanWrappedLanding', component: stub }] })
  router.push('/')
  await router.isReady()
  return mount(ClanImportView, { global: { plugins: [router] } })
}

describe('the clan import page', () => {
  it('has one h1 and sends both buttons to the import window on the Clans page', async () => {
    const w = await mountIt()
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.find('h1').text()).toBe(CLAN_IMPORT.h1)
    expect(w.findAll('a.btn-primary').map((a) => a.attributes('href'))).toEqual(['/clans?import=1', '/clans?import=1'])
  })

  it('pictures the import, a race, a bingo board, Clan Wrapped, join requirements and a Discord post, and says they are examples', async () => {
    const w = await mountIt()
    expect(w.find('.cip-bridge').exists()).toBe(true)
    expect(w.find('.cip-race').exists()).toBe(true)
    expect(w.findAll('.cip-bingo-grid li')).toHaveLength(9)
    expect(w.find('.cip-discord').exists()).toBe(true)
    expect(w.findAll('.cip-wrapped li')).toHaveLength(4)
    expect(w.findAll('.cip-reqs li')).toHaveLength(3)
    expect(w.findAll('.cip-demo-tag')).toHaveLength(6)
  })

  it('has jump buttons under the hero that lead to each pictured feature', async () => {
    const w = await mountIt()
    const buttons = w.findAll('.cip-jump button')
    expect(buttons.map((b) => b.text())).toEqual(['run competitions', 'run a bingo', 'get a year in review', 'choose who can join', 'post to Discord'])
    for (const id of ['race', 'bingo', 'wrapped', 'requirements', 'discord']) expect(w.find(`#cip-f-${id}`).exists()).toBe(true)
  })

  it('shows the steps, what comes over, what does not, what a clan gets and every question', async () => {
    const w = await mountIt()
    expect(w.findAll('.cip-flow li')).toHaveLength(CLAN_IMPORT.steps.length)
    expect(w.findAll('.cip-tiles li')).toHaveLength(CLAN_IMPORT.brings.items.length + CLAN_IMPORT.gets.items.length - 5)
    expect(w.findAll('.cip-stays li')).toHaveLength(CLAN_IMPORT.stays.points.length)
    expect(w.findAll('.cip-faq details')).toHaveLength(CLAN_IMPORT.faq.length)
    expect(w.text()).toContain('What does not come over')
    for (const f of CLAN_IMPORT.gets.items) expect(w.text()).toContain(f.text)
    for (const i of CLAN_IMPORT.brings.items) expect(w.text()).toContain(i.text)
  })
})
