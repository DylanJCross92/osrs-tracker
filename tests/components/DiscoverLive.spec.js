// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import DiscoverLive from '@/components/discover/DiscoverLive.vue'

const at = (m) => new Date(Date.UTC(2026, 11, 10, 12, m)).toISOString()
const ev = (id, username, kind, minute, more = {}) => ({ id, playerId: username, username, displayName: username, kind, at: at(minute), ...more })
const events = [
  ev(1, 'Amy', 'max', 50, { skill: 'Agility', from: 98, to: 99 }),
  ev(2, 'Amy', 'levelup', 40, { skill: 'Mining', from: 60, to: 61 }),
  ev(3, 'Bo', 'gain', 30, { xp: 422900 }),
  ev(4, 'Cy', 'milestone', 20, { title: '100M total XP' }),
  ev(5, 'Di', 'levelup', 10, { skill: 'Fishing', from: 70, to: 71 }),
]
const make = (list = events) => mount(DiscoverLive, { props: { events: list, ago: () => '1h' }, global: { stubs: { RouterLink: RouterLinkStub } } })

describe('Discover: the "Just happened" line', () => {
  it('shows the newest line of three different players', () => {
    const lines = make().findAll('li').map((li) => li.find('.dsc-now-text').text().replace(/\s+/g, ' '))
    expect(lines).toEqual(['Amy hit level 99 Agility', 'Bo gained +422.9K XP', 'Cy unlocked 100M total XP'])
  })

  it('asks for the full feed, and is left out when nothing has happened', async () => {
    const w = make()
    await w.find('.dsc-now-all').trigger('click')
    expect(w.emitted('all')).toHaveLength(1)
    expect(make([]).find('.dsc-now').exists()).toBe(false)
  })
})
