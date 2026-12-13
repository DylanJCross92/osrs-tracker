// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import DiscoverChampions from '@/components/discover/DiscoverChampions.vue'

const player = (id, username, xp) => ({ id, username, displayName: username, gains: { day: { xp }, week: { xp } } })
const open = (props = {}) =>
  mount(DiscoverChampions, {
    props: { players: [player(1, 'zezima', 3000), player(2, 'lynx', 1000)], topGainer: { username: 'zezima', days: 5, bestXp: 4_100_000, tenure: { text: '3 hours' } }, ...props },
    global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true, PlayerBadge: true, CheerPill: true } },
  })

describe('the champion cards', () => {
  it("keeps the leader's record in the corner, out of the card's height, on Today only", () => {
    const w = open()
    expect(w.findAll('.dsc-champ-tenure > span').map((s) => s.text())).toEqual(['3 hours at the top', '5 days as top gainer', 'best +4.1M'])
    // The line under the figures is only for those behind, the same on every period.
    expect(w.find('.dsc-champ.p1 .dsc-champ-record').exists()).toBe(false)
    expect(w.find('.dsc-champ.p2 .dsc-champ-record').text()).toContain('behind first')
    expect(open({ period: 'week' }).find('.dsc-champ-tenure').exists()).toBe(false)
  })
})
