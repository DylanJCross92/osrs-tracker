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

describe('the champions lists', () => {
  const three = (n) => Array.from({ length: n }, (_, i) => player(i + 1, `p${i + 1}`, 5000 - i * 100))
  it('shows the top three for today, this week and this month side by side', () => {
    const w = open({ players: three(5) })
    expect(w.findAll('.dsc-col-head h3').map((h) => h.text())).toEqual(['Today', 'This week', 'This month'])
    const cols = w.findAll('.dsc-col')
    expect(cols).toHaveLength(3)
    // Each list is that period's three biggest gainers; only today's has the congratulate button.
    expect(cols[0].findAll('.dsc-row')).toHaveLength(3)
    expect(cols[1].findAll('.dsc-row')).toHaveLength(3)
  })
  it("keeps the leader's record as hover text on Today's first row only", () => {
    const w = open()
    expect(w.find('.is-day .dsc-row.p1').attributes('title')).toBe('zezima: 3 hours at the top')
    expect(w.find('.is-day .dsc-row.p2').attributes('title')).toBeUndefined()
    expect(w.find('.is-week .dsc-row.p1').attributes('title')).toBeUndefined()
  })
  it('says so when nobody has gained XP in a period, and has no period buttons', () => {
    const w = open({ players: [player(1, 'zezima', 3000)] })
    expect(w.find('.is-month .dsc-empty').text()).toContain('this month')
    expect(w.find('.dsc-seg').exists()).toBe(false)
  })
  it('is plain lists with no podium, laurel or boxed cards', () => {
    expect(open().find('.dsc-laurel, .dsc-crowned, .dsc-top3').exists()).toBe(false)
  })
})
