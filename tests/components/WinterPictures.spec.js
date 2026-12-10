import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useWinter } from '@/composables/useWinter'
import { useAvatarsStore } from '@/stores/avatars'

vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatars: vi.fn(async () => ({ avatars: { photo: 7 }, themes: {} })), avatarUrl: (name, v) => `/a/${name}?v=${v}` } }))

const show = async (name) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  await useAvatarsStore().ensureLoaded()
  return mount(PlayerAvatar, { props: { name }, global: { plugins: [pinia] } })
}

describe('snow on profile pictures', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }))
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  it('rests on generated and uploaded pictures in winter, and the switch takes it off', async () => {
    vi.setSystemTime(new Date('2026-12-10T12:00:00'))
    const drawn = await show('plain')
    const photo = await show('photo')
    expect(drawn.find('.snowcap').exists()).toBe(true)
    expect(photo.find('.snowcap').exists()).toBe(true)
    expect(photo.find('image').attributes('href')).toBe('/a/photo?v=7')

    const { toggle } = useWinter()
    toggle()
    await nextTick()
    expect(drawn.find('.snowcap').exists()).toBe(false)
    expect(photo.find('img').attributes('src')).toBe('/a/photo?v=7')
    expect(localStorage.getItem('tickgains:snow-off')).toBe('1')
    toggle()
    await nextTick()
    expect(drawn.find('.snowcap').exists()).toBe(true)
  })

  it('is gone the rest of the year', async () => {
    vi.setSystemTime(new Date('2027-03-01T12:00:00'))
    expect((await show('plain')).find('.snowcap').exists()).toBe(false)
    expect((await show('photo')).find('img').exists()).toBe(true)
  })
})
