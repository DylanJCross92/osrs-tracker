// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import StatsDiscord from '@/components/admin/stats/StatsDiscord.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { discord: vi.fn() } }))

const data = {
  days: 30, uses: 12, dmUses: 2, servers: 2, people: 5, dmPeople: 1,
  daily: [{ day: '2026-12-23', uses: 4 }, { day: '2026-12-24', uses: 8 }],
  commands: [{ command: 'gains', uses: 7 }, { command: 'clan top', uses: 5 }],
  serverList: [
    { guildId: '111111111111111111', uses: 9, people: 4, lastDay: '2026-12-24', topCommand: 'gains', clan: { name: 'The Killer Clan', slug: 'the-killer-clan' } },
    { guildId: '222222222222222222', uses: 1, people: 1, lastDay: '2026-12-20', topCommand: 'quest', clan: null },
  ],
}

async function open() {
  statsApi.discord.mockResolvedValue(data)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }, { path: '/clans/:slug', name: 'clan', component: { template: '<i />' } }] })
  const w = mount(StatsDiscord, { props: { days: 30 }, global: { plugins: [router], stubs: { CopyButton: { props: ['action'], template: '<button><slot /></button>' } } } })
  await flushPromises()
  return w
}

describe('Discord bot usage page', () => {
  it('shows the totals, the commands and each server, naming a clan where one is connected', async () => {
    const w = await open()
    const tiles = w.findAll('.st-tile-num').map((t) => t.text())
    expect(tiles).toEqual(['12', '5', '2'])
    expect(w.text()).toContain('/clan top')
    const rows = w.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('The Killer Clan')
    expect(rows[0].text()).toContain('111111111111111111')
    expect(rows[1].text()).toContain('222222222222222222')
    expect(rows[1].text()).toContain('/quest')
  })

  it('says so when no server has used the bot', async () => {
    statsApi.discord.mockResolvedValue({ ...data, serverList: [], servers: 0 })
    const w = mount(StatsDiscord, { props: { days: 7 }, global: { stubs: { CopyButton: true, RouterLink: true } } })
    await flushPromises()
    expect(w.text()).toContain('No server has used a command')
  })
})
