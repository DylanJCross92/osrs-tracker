// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { playersApi } from '@/api/players'
import DiscoverNines from '@/components/discover/DiscoverNines.vue'

const nine = (id, username, nines) => ({ id, username, displayName: username, featured: { skill: 'Agility', at: '2026-11-01T00:00:00Z', nines, cheers: 0 } })
const make = (list) => mount(DiscoverNines, { props: { list }, global: { stubs: { RouterLink: RouterLinkStub, CheerPill: true, PlayerAvatar: { props: ['name'], template: '<i class="av">{{ name }}</i>' } } } })

vi.mock('@/api/players', () => ({ playersApi: { discoverNines: vi.fn() } }))

describe('Discover: Fresh 99s', () => {
  it('opens every recent 99 a few rows at a time, and closes again', async () => {
    const many = Array.from({ length: 30 }, (_, i) => nine(i + 1, `P${i + 1}`, 2))
    playersApi.discoverNines.mockResolvedValue({ nines: many })
    const w = make(many.slice(0, 8))
    const more = () => w.find('.dsc-sec-head .dsc-more')
    expect(more().text()).toBe('See more 99s')
    await more().trigger('click')
    await flushPromises()
    expect(w.findAll('.dsc-nine')).toHaveLength(24)
    await w.find('.dsc-nines-note .dsc-more').trigger('click')
    expect(w.findAll('.dsc-nine')).toHaveLength(30)
    expect(w.find('.dsc-nines-note').exists()).toBe(false)
    await more().trigger('click')
    expect(w.findAll('.dsc-nine')).toHaveLength(8)
  })

  it('gives the year for a 99 from before this one', () => {
    const old = { ...nine(1, 'Amy', 2), featured: { skill: 'Agility', at: '2020-11-29T12:00:00Z', nines: 2, cheers: 0 } }
    expect(make([old]).find('.dsc-nine small').text()).toContain('2020')
  })

  it('says so when the list cannot be loaded, and keeps the row', async () => {
    playersApi.discoverNines.mockRejectedValue(new Error('down'))
    const w = make(Array.from({ length: 8 }, (_, i) => nine(i + 1, `P${i + 1}`, 1)))
    await w.find('.dsc-sec-head .dsc-more').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Could not load more 99s')
    expect(w.findAll('.dsc-nine')).toHaveLength(8)
  })

  it('shows a first 99 as an untrimmed cape and later ones trimmed, with the picture of the player', () => {
    const tiles = make([nine(1, 'Amy', 1), nine(2, 'Bo', 4)]).findAll('.dsc-nine')
    const cape = (t) => t.find('.dsc-cape img')
    expect(cape(tiles[0]).attributes('src')).toContain('Agility_cape_detail')
    expect(cape(tiles[0]).attributes('alt')).toBe('Untrimmed Agility cape')
    expect(tiles[0].find('small').text()).toContain('First 99')
    expect(cape(tiles[1]).attributes('src')).toContain('Agility_cape(t)_detail')
    expect(tiles[1].find('small').text()).not.toContain('First 99')
    expect(tiles.map((t) => t.find('.av').text())).toEqual(['Amy', 'Bo'])
  })

  it("falls back to the skill's icon when the cape picture does not load", async () => {
    const w = make([nine(1, 'Amy', 1)])
    const img = w.find('.dsc-cape img')
    await img.trigger('error')
    expect(img.element.dataset.fallback).toBe('1')
    expect(img.attributes('src') || img.element.src).not.toContain('_cape')
  })

  it('opens the road to 99 from a tile', async () => {
    const w = mount(DiscoverNines, { props: { list: [nine(1, 'Amy', 1)] }, global: { stubs: { RouterLink: RouterLinkStub, CheerPill: true, PlayerAvatar: true, DiscoverJourney: { props: ['nine'], template: '<div class="road">{{ nine.username }}</div>' }, teleport: true } } })
    expect(w.find('.road').exists()).toBe(false)
    await w.find('.dsc-nine-open').trigger('click')
    expect(w.find('.road').text()).toBe('Amy')
  })
})
