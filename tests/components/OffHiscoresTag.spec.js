// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import OffHiscoresTag from '@/components/OffHiscoresTag.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'

vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatars: vi.fn(async () => ({ avatars: {}, themes: {}, offHiscores: { gone: 4 } })), avatarUrl: () => '' } }))

describe('players the hiscores no longer have', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('marks them with a tag that says why, naming a name change first', async () => {
    const w = mount(OffHiscoresTag, { props: { name: 'Gone' } })
    await flushPromises()
    await flushPromises()
    expect(w.text()).toBe('Not on hiscores')
    const title = w.find('.ohs-tag').element.title
    expect(title).toMatch(/4 days in a row/)
    expect(title).toMatch(/changed their name/)
  })

  it('shows nothing for a player the hiscores do have', async () => {
    const w = mount(OffHiscoresTag, { props: { name: 'Here' } })
    await flushPromises()
    expect(w.find('.ohs-tag').exists()).toBe(false)
  })

  it('greys their picture and marks its corner', async () => {
    const gone = mount(ThemedAvatar, { props: { name: 'Gone' } })
    const here = mount(ThemedAvatar, { props: { name: 'Here' } })
    await flushPromises()
    expect(gone.find('.pavatar').classes()).toContain('pavatar-off')
    expect(gone.find('.tav-off').exists()).toBe(true)
    expect(here.find('.pavatar').classes()).not.toContain('pavatar-off')
    expect(here.find('.tav-off').exists()).toBe(false)
    expect(mount(PlayerAvatar, { props: { name: 'gone' } }).find('.pavatar').classes()).toContain('pavatar-off')
  })
})
