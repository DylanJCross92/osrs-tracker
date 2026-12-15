// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { createPinia } from 'pinia'

const api = vi.hoisted(() => ({
  avatars: vi.fn(async () => ({})),
  themes: vi.fn(async () => ({ theme: null, unlocked: ['midnight', 'plum', 'stone', 'skill99:Mining'], facts: { fireWins: 0, combat: 100, overallLevel: 1500, overallXp: 90_000_000, skills: { Mining: { level: 99, xp: 14_000_000 }, Magic: { level: 87, xp: 4_000_000 } } } })),
  save: vi.fn(async (u, p) => ({ theme: p.theme || null })),
}))
vi.mock('@/api/profilePage', () => ({ profilePageApi: api }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import ProfileThemeEmblem from '@/components/profile/ProfileThemeEmblem.vue'
import ProfileThemePicker from '@/components/profile/ProfileThemePicker.vue'
import ProfileThemeScene from '@/components/profile/ProfileThemeScene.vue'
import { useProfileTheme } from '@/composables/useProfileTheme'
import { track } from '@/utils/analytics'
import { themeByKey } from '@/data/profileThemes'
import { gameImage } from '@/utils/gameImage'

const open = async (props = {}) => {
  const w = mount(ProfileThemePicker, { props: { username: 'zezima', ...props }, global: { plugins: [createPinia()] } })
  await flushPromises()
  return w
}
const choose = (w, key) => w.find(`[data-theme-key="${key}"]`).trigger('click')
const saveButton = (w) => w.find('.tp-foot .btn-primary')

describe('the theme picker', () => {
  beforeEach(() => vi.clearAllMocks())

  it('tries an unlocked theme on straight away, and keeps it only when saved', async () => {
    const w = await open()
    expect(w.text()).toContain('5 of 58 unlocked')
    expect(saveButton(w).attributes('disabled')).toBeDefined()
    await choose(w, 'skill99:Mining')
    expect(w.emitted('preview')).toEqual([['skill99:Mining', false]])
    expect(api.save).not.toHaveBeenCalled()
    await saveButton(w).trigger('click')
    await flushPromises()
    expect(api.save).toHaveBeenCalledWith('zezima', { theme: 'skill99:Mining' })
    expect(w.emitted('saved')[0][0]).toEqual({ theme: 'skill99:Mining' })
    expect(w.emitted('close')).toHaveLength(1)
    w.unmount()
  })

  it('tries a locked theme on, says what it needs, and will not save it', async () => {
    const w = await open()
    await choose(w, 'skill99:Magic')
    expect(w.find('.tp-hint').text()).toBe('Previewing Magic cape: orbiting spell orbs. Reach 99 Magic to unlock it. Level 87 now.')
    await choose(w, 'firekeeper')
    expect(w.find('.tp-hint').text()).toBe('Previewing Firekeeper: flames and embers. Be the Firekeeper of any campfire to unlock it. No campfire wins yet.')
    expect(w.emitted('preview')).toEqual([['skill99:Magic', true], ['firekeeper', true]])
    expect(saveButton(w).text()).toBe('Locked')
    expect(saveButton(w).attributes('disabled')).toBeDefined()
    await saveButton(w).trigger('click')
    expect(api.save).not.toHaveBeenCalled()
    await choose(w, 'skill99:Mining')
    expect(saveButton(w).text()).toBe('Save theme')
    expect(saveButton(w).attributes('disabled')).toBeUndefined()
    w.unmount()
  })

  it('does not claim a locked theme was earned while it is only being previewed', () => {
    const theme = themeByKey('skill99:Magic')
    expect(mount(ProfileThemeEmblem, { props: { theme } }).attributes('title')).toBe('99 Magic')
    const tried = mount(ProfileThemeEmblem, { props: { theme, locked: true } })
    expect(tried.attributes('title')).toBe('Reach 99 Magic to unlock Magic cape')
  })

  it('holds the cape or the campfire up in the header, and nothing for the rest', async () => {
    const cape = mount(ProfileThemeEmblem, { props: { theme: themeByKey('skill200:Agility') } })
    expect(cape.find('img').attributes('src')).toContain('/images/render/Agility_cape(t)_detail.png')
    await cape.find('img').trigger('error')
    expect(cape.find('img').attributes('src')).toBe(gameImage('wiki', 'Agility_cape(t).png'))
    expect(cape.attributes('title')).toBe('200M Agility XP')
    const fire = mount(ProfileThemeEmblem, { props: { theme: themeByKey('firekeeper') } })
    expect(fire.find('img').exists()).toBe(false)
    expect(fire.findAll('svg path').length).toBeGreaterThan(5)
  })

  it('leaves the cape out of the faint scene behind the page, as the header holds it', () => {
    const theme = themeByKey('skill99:Agility')
    expect(mount(ProfileThemeScene, { props: { theme } }).find('.tb-cape').exists()).toBe(true)
    const behind = mount(ProfileThemeScene, { props: { theme, page: true } })
    expect(behind.classes()).toContain('tb-page')
    expect(behind.find('.tb-cape').exists()).toBe(false)
  })

  it('shows the scene that goes with the pick inside the panel', async () => {
    const w = await open()
    expect(w.find('.tp-scene').exists()).toBe(false)
    await choose(w, 'skill99:Mining')
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(w.find('.tp-scene .tb-mining.tb-compact').attributes('aria-label')).toBe('Mining cape scene')
    await choose(w, 'plum')
    expect(w.find('.tp-scene').exists()).toBe(false)
    w.unmount()
  })

  it('puts the page back when cancelled', async () => {
    const w = await open({ current: 'plum' })
    await choose(w, 'classic')
    await w.find('.tp-foot .btn-ghost').trigger('click')
    expect(w.emitted('preview')).toEqual([['', false], [null]])
    expect(api.save).not.toHaveBeenCalled()
    w.unmount()
  })
})

describe('trying themes on an unclaimed profile', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lets anyone try them on, and the way to keep one is to claim the profile', async () => {
    const w = await open({ mode: 'try', displayName: 'Zezima' })
    expect(w.find('h2').text()).toBe('Try a profile theme')
    expect(w.text()).toContain("5 of 58 unlocked on Zezima's stats")
    expect(saveButton(w).text()).toBe('Claim this profile')
    await choose(w, 'skill99:Mining')
    expect(saveButton(w).text()).toBe('Claim this profile to keep it')
    await choose(w, 'skill99:Magic')
    expect(saveButton(w).text()).toBe('Claim this profile')
    expect(saveButton(w).attributes('disabled')).toBeUndefined()
    await saveButton(w).trigger('click')
    expect(w.emitted('claim')).toEqual([[{ theme: '', picked: 'skill99:Magic', locked: true }]])
    expect(api.save).not.toHaveBeenCalled()
    // Only the first pick is counted as a try.
    expect(track.mock.calls.filter(([name]) => name === 'theme_try')).toEqual([['theme_try', { theme: 'skill99:Mining', locked: false, mode: 'try' }]])
    w.unmount()
  })

  it('opens on the theme that was offered, and says to finish a claim already started', async () => {
    const w = await open({ mode: 'try', pending: true, start: 'skill99:Mining' })
    expect(w.emitted('preview')).toEqual([['skill99:Mining', false]])
    expect(saveButton(w).text()).toBe('Finish claiming to keep it')
    await w.setProps({ start: 'plum' })
    await flushPromises()
    expect(w.emitted('preview').at(-1)).toEqual(['plum', false])
    w.unmount()
  })
})

describe('dressing the page', () => {
  it('sets the colors while a theme is worn and takes them off again', async () => {
    const key = ref(null)
    const Page = defineComponent({ setup: () => (useProfileTheme(() => key.value), () => h('div')) })
    const root = document.documentElement
    const w = mount(Page, { global: { plugins: [createPinia()] } })
    expect(root.style.getPropertyValue('--gold')).toBe('')
    key.value = 'skill99:Mining'
    await flushPromises()
    expect(root.style.getPropertyValue('--gold')).toMatch(/^#[0-9a-f]{6}$/)
    expect(root.dataset.profileTheme).toBe('skill99:Mining')
    key.value = ''
    await flushPromises()
    expect(root.style.getPropertyValue('--gold')).toBe('')
    key.value = 'plum'
    await flushPromises()
    w.unmount()
    expect(root.style.getPropertyValue('--gold')).toBe('')
    expect(root.dataset.profileTheme).toBeUndefined()
  })
})
