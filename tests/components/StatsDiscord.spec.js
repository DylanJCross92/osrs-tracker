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
  commands: [{ command: 'gains', uses: 7, timed: 7, sorries: 2, errors: 0, slow: 1, avgMs: 2100 }, { command: 'clan top', uses: 5, timed: 5, sorries: 0, errors: 1, slow: 0, avgMs: 900 }],
  serverList: [
    { guildId: '111111111111111111', uses: 9, people: 4, lastDay: '2026-12-24', topCommand: 'gains', clan: { name: 'The Killer Clan', slug: 'the-killer-clan' } },
    { guildId: '222222222222222222', uses: 1, people: 1, lastDay: '2026-12-20', topCommand: 'quest', clan: null },
  ],
  problems: { timed: 12, sorries: 2, errors: 1, slow: 1, avgMs: 1800 },
  topPlayers: [{ username: 'zezima', displayName: 'Zezima', uses: 6, days: 3 }, { username: 'lynx titan', displayName: 'Lynx Titan', uses: 2, days: 1 }],
  linked: { total: 4, recent: 1, claimed: 2, list: [{ username: 'zezima', displayName: 'Zezima', linkedAt: '2026-12-20T15:00:00Z', claimed: true }, { username: 'woox', displayName: 'Woox', linkedAt: '2026-12-19T15:00:00Z', claimed: false }] },
}

async function open() {
  statsApi.discord.mockResolvedValue(data)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }, { path: '/clans/:slug', name: 'clan', component: { template: '<i />' } }, { path: '/player/:username', name: 'playerDetail', component: { template: '<i />' } }] })
  const w = mount(StatsDiscord, { props: { days: 30 }, global: { plugins: [router], stubs: { CopyButton: { props: ['action'], template: '<button><slot /></button>' } } } })
  await flushPromises()
  return w
}

describe('Discord bot usage page', () => {
  it('shows the totals, the commands and each server, naming a clan where one is connected', async () => {
    const w = await open()
    const tiles = w.findAll('.st-tile-num').map((t) => t.text())
    expect(tiles).toEqual(['12', '5', '2', '3'])
    expect(w.text()).toContain('/clan top')
    const rows = w.find('[aria-labelledby="st-dc-servers"]').findAll('tbody tr')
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

  it('shows what went wrong, the most looked-up players and who linked a player, without a Discord user anywhere', async () => {
    const w = await open()
    const how = w.find('[aria-labelledby="st-dc-how"]')
    expect(how.text()).toContain('/gains')
    expect(how.findAll('tbody tr')).toHaveLength(2)
    expect(how.text()).toContain('2.1 s')
    expect(how.text()).toContain('900 ms')
    expect(w.text()).toContain('1 on our side')
    const players = w.find('[aria-labelledby="st-dc-players"]')
    expect(players.findAll('tbody tr').map((r) => r.text())[0]).toContain('Zezima')
    const linked = w.find('[aria-labelledby="st-dc-linked"]')
    expect(linked.text()).toContain('4 linked')
    expect(linked.findAll('tbody tr')).toHaveLength(2)
    expect(linked.findAll('tbody tr')[0].text()).toContain('Yes')
    expect(linked.findAll('tbody tr')[1].text()).not.toContain('Yes')
  })

  it('says counting just began when no outcome has been kept yet, and has nothing to list', async () => {
    statsApi.discord.mockResolvedValue({ ...data, problems: { timed: 0, sorries: 0, errors: 0, slow: 0, avgMs: null }, topPlayers: [], linked: { total: 0, recent: 0, claimed: 0, list: [] } })
    const w = mount(StatsDiscord, { props: { days: 30 }, global: { stubs: { CopyButton: true, RouterLink: true } } })
    await flushPromises()
    expect(w.find('[aria-labelledby="st-dc-how"]').exists()).toBe(false)
    expect(w.text()).toContain('Counting began with this update')
    expect(w.text()).toContain('No player has been looked up yet')
    expect(w.text()).toContain('Nobody has linked a player yet')
  })
})
