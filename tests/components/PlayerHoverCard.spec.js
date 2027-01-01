import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

vi.mock('@/api/players', () => ({ playersApi: { some: vi.fn() } }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatars: vi.fn(async () => ({ avatars: {}, themes: {}, offHiscores: {} })), avatarUrl: () => '' } }))
import { playersApi } from '@/api/players'
import PlayerHoverCard from '@/components/PlayerHoverCard.vue'
import { _resetQuick } from '@/utils/playerQuick'
import { useRivals } from '@/composables/useRivals'

const ann = {
  username: 'Ann',
  displayName: 'Ann',
  mode: 'main',
  accountType: 'hardcore',
  build: 'main',
  lastCheckedAt: new Date().toISOString(),
  latest: { overallXp: 1234567, overallRank: 4321, overallLevel: 2100, skills: { Attack: { level: 99 }, Strength: { level: 99 }, Defence: { level: 99 }, Hitpoints: { level: 99 }, Prayer: { level: 99 } }, capturedAt: new Date().toISOString() },
  gains: { day: { xp: 50000 }, week: { xp: 300000, topSkill: 'Mining' }, month: { xp: 900000 } },
  offHiscores: null,
}

const over = (el) => el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }))

describe('the player card', () => {
  let w
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    _resetQuick()
    playersApi.some.mockResolvedValue({ players: [ann] })
    w = mount(PlayerHoverCard, { attachTo: document.body })
  })
  afterEach(() => {
    w.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  const link = (href, name) => {
    const a = document.createElement('a')
    a.setAttribute('href', href)
    a.textContent = name
    document.body.appendChild(a)
    return a
  }

  it('shows their numbers after a pause on a link to their profile', async () => {
    const a = link('/player/Ann', 'Ann')
    over(a)
    expect(document.querySelector('.phc')).toBe(null)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    const text = document.querySelector('.phc').textContent
    expect(text).toContain('1,234,567')
    expect(text).toContain('#4,321')
    expect(text).toContain('2,100')
    expect(text).toContain('Hardcore ironman')
    expect(text).toContain('+50K XP')
    expect(text).toContain('Mining')
    // The top skill carries its own icon.
    expect(document.querySelector('.phc-skill img').getAttribute('src')).toBe('/icons/skills/mining.gif')
  })

  it('works for anything marked with a name, and goes when the mouse leaves', async () => {
    const pic = document.createElement('span')
    pic.setAttribute('data-player', 'Ann')
    document.body.appendChild(pic)
    over(pic)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).not.toBe(null)
    pic.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
  })

  it('shows nothing for a link that is not a profile, or a player the site does not track', async () => {
    over(link('/clans/x', 'A clan'))
    await vi.advanceTimersByTimeAsync(500)
    expect(document.querySelector('.phc')).toBe(null)
    playersApi.some.mockResolvedValue({ players: [] })
    over(link('/player/Nobody', 'Nobody'))
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
  })

  it('stays away from anything marked as not wanting it, like the account menu', async () => {
    const menu = document.createElement('div')
    menu.setAttribute('data-no-player-card', '')
    const pic = document.createElement('span')
    pic.setAttribute('data-player', 'Ann')
    menu.appendChild(pic)
    document.body.appendChild(menu)
    over(pic)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
  })

  it('stays away from a picture inside a button, like a player picker', async () => {
    const btn = document.createElement('button')
    const pic = document.createElement('span')
    pic.setAttribute('data-player', 'Ann')
    btn.appendChild(pic)
    document.body.appendChild(btn)
    over(pic)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
  })

  it('leaves a badge inside a player row to its own tooltip, and drops the card when the mouse moves onto it', async () => {
    const a = link('/player/Ann', 'Ann')
    const badge = document.createElement('span')
    badge.setAttribute('title', 'Ann: 1 hour at the top')
    a.appendChild(badge)
    over(badge)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
    over(a)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc')).not.toBe(null)
    over(badge)
    await flushPromises()
    expect(document.querySelector('.phc')).toBe(null)
  })

  it('shows the following icon beside the name of a player you follow', async () => {
    useRivals().addRival('Ann')
    const a = link('/player/Ann', 'Ann')
    over(a)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc-name .is-relation.is-following')).not.toBe(null)
    useRivals().removeRival('Ann')
  })

  it('shows no icon for a player you neither follow nor are friends with', async () => {
    const a = link('/player/Ann', 'Ann')
    over(a)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(document.querySelector('.phc-name')).not.toBe(null)
    expect(document.querySelector('.phc-name .is-relation')).toBe(null)
  })

  it('does not show for a quick pass over a name', async () => {
    const a = link('/player/Ann', 'Ann')
    over(a)
    await vi.advanceTimersByTimeAsync(100)
    a.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
    await vi.advanceTimersByTimeAsync(600)
    expect(document.querySelector('.phc')).toBe(null)
  })
})
