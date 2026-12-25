// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import OsrsBingoView from '@/views/OsrsBingoView.vue'
import { OSRS_BINGO } from '@/data/osrsBingo'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

const mountIt = async () => {
  const stub = { template: '<i />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: OsrsBingoView }, { path: '/clans', name: 'clans', component: stub }, { path: '/clans/mine', component: stub }] })
  router.push('/')
  await router.isReady()
  return mount(OsrsBingoView, { global: { plugins: [router] } })
}

describe('the OSRS bingo maker page', () => {
  it('has one h1 and links to making a bingo', async () => {
    const w = await mountIt()
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.find('h1').text()).toBe(OSRS_BINGO.h1)
    expect(w.findAll('a.btn-primary').map((a) => a.attributes('href'))).toEqual(['/clans/mine', '/clans/mine'])
  })

  it('draws the example board, the steps, the presets and the questions', async () => {
    const w = await mountIt()
    expect(w.findAll('.obp-tile')).toHaveLength(25)
    expect(w.find('.obp-tile.is-free').text()).toBe('Free square')
    expect(w.findAll('.obp-steps li')).toHaveLength(OSRS_BINGO.steps.length)
    expect(w.findAll('.obp-themes li')).toHaveLength(OSRS_BINGO.presets.themes.length)
    expect(w.findAll('.obp-faq details')).toHaveLength(OSRS_BINGO.faq.length)
  })
})
