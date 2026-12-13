// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'

const api = vi.hoisted(() => ({
  themes: vi.fn(async () => ({ unlocked: ['midnight', 'skill99:Mining'], facts: { skills: { Mining: { level: 99, xp: 14_000_000 } } } })),
  save: vi.fn(async (u, p) => ({ bio: p.bio, theme: p.theme || null })),
}))
vi.mock('@/api/profilePage', () => ({ profilePageApi: api }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import CustomizeProfileModal from '@/components/profile/CustomizeProfileModal.vue'
import { themeByKey } from '@/data/profileThemes'

const open = async (page = {}) => {
  const w = mount(CustomizeProfileModal, { props: { username: 'zezima', page: { bio: '', theme: null, ...page } }, global: { plugins: [createPinia()], stubs: { PlayerAvatar: true } } })
  await flushPromises()
  return w
}
const tiles = (w) => w.findAll('.cz-theme').map((b) => b.attributes('aria-label'))
const tile = (w, key) => w.find(`.cz-theme[aria-label="${themeByKey(key).name}"]`)
const button = (w, text) => w.findAll('button').find((b) => b.text() === text)

describe('choosing a theme in Customize', () => {
  beforeEach(() => vi.clearAllMocks())

  it('offers the unlocked themes, tries a pick on the page and saves it', async () => {
    const w = await open()
    expect(tiles(w)).toEqual(['Classic gold', themeByKey('midnight').name, themeByKey('skill99:Mining').name])
    await tile(w, 'midnight').trigger('click')
    expect(tile(w, 'midnight').attributes('aria-pressed')).toBe('true')
    expect(w.emitted('preview').at(-1)).toEqual(['midnight'])
    await button(w, 'Save changes').trigger('click')
    await flushPromises()
    expect(api.save).toHaveBeenCalledWith('zezima', { bio: '', pinnedAchievement: '', theme: 'midnight' })
    expect(w.emitted('close')).toBeTruthy()
  })

  it('leaves the theme alone when it was not changed, and drops the try-on on closing', async () => {
    // One they wear stays on offer, whatever their stats say now.
    const w = await open({ theme: 'plum' })
    expect(tiles(w)).toContain(themeByKey('plum').name)
    await button(w, 'Save changes').trigger('click')
    await flushPromises()
    expect(api.save).toHaveBeenCalledWith('zezima', { bio: '', pinnedAchievement: '' })
    w.unmount()
    expect(w.emitted('preview').at(-1)).toEqual([null])
  })

  it('goes on to all the themes, saving what was typed on the way', async () => {
    const w = await open()
    await button(w, 'See all themes and how to unlock them').trigger('click')
    await flushPromises()
    expect(api.save).not.toHaveBeenCalled()
    expect(w.emitted('themes')).toHaveLength(1)
    await w.find('textarea').setValue('Hello')
    await button(w, 'Save and see all themes').trigger('click')
    await flushPromises()
    expect(api.save).toHaveBeenCalledWith('zezima', { bio: 'Hello', pinnedAchievement: '' })
    expect(w.emitted('themes')).toHaveLength(2)
  })
})
