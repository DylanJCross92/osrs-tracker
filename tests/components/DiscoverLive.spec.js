// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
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
const make = (list = events) => mount(DiscoverLive, { props: { events: list, ago: () => '1h' }, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })

describe('Discover: the "Just happened" line', () => {
  it('shows the newest line of three different players', () => {
    const lines = make().findAll('li').map((li) => `${li.find('b').text()} ${li.find('.dsc-now-text').text().replace(/\s+/g, ' ')}`)
    expect(lines).toEqual(['Amy hit level 99 Agility', 'Bo gained +422.9K XP', 'Cy unlocked 100M total XP'])
  })

  it('asks for the full feed, and is left out when nothing has happened', async () => {
    const w = make()
    await w.find('.dsc-now-all').trigger('click')
    expect(w.emitted('all')).toHaveLength(1)
    expect(make([]).find('.dsc-now').exists()).toBe(false)
  })
})

describe('Discover: the line moves while the page is open', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(at(55)) }))
  afterEach(() => vi.useRealTimers())
  const names = (w) => w.findAll('li b').map((b) => b.text())
  const wait = async (w, ms) => {
    await vi.advanceTimersByTimeAsync(ms)
    await w.vm.$nextTick()
  }

  it('gives another player a turn at the front, and everyone a go before anyone repeats', async () => {
    const w = make()
    await wait(w, 4000)
    expect(names(w)).toEqual(['Di', 'Amy', 'Bo'])
    await wait(w, 9000)
    expect(names(w)).toEqual(['Cy', 'Di', 'Amy'])
    w.unmount()
  })

  it('drops real news in first, oldest to newest, and marks it', async () => {
    const w = make()
    await w.setProps({ events: [ev(7, 'Fay', 'gain', 54, { xp: 900 }), ev(6, 'Ed', 'gain', 52, { xp: 500 }), ...events] })
    await wait(w, 1200)
    expect(names(w)[0]).toBe('Ed')
    await wait(w, 2500)
    expect(names(w).slice(0, 2)).toEqual(['Fay', 'Ed'])
    expect(w.findAll('li')[0].classes()).toContain('fresh')
    w.unmount()
  })

  it('holds still while the mouse or the keyboard is on it', async () => {
    const w = make()
    const before = names(w)
    await w.find('.dsc-now').trigger('focusin')
    await wait(w, 30_000)
    expect(names(w)).toEqual(before)
    await w.find('.dsc-now').trigger('focusout')
    await wait(w, 2000)
    expect(names(w)).not.toEqual(before)
    w.unmount()
  })

  it('stays as it is when there is nobody else to show', async () => {
    const w = make(events.slice(0, 4))
    await wait(w, 60_000)
    expect(names(w)).toEqual(['Amy', 'Bo', 'Cy'])
    w.unmount()
  })
})
