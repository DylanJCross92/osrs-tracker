// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const selectedProfile = ref(null)
const loggedIn = ref(false)
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ selectedProfile, loggedIn }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player: ref(null) }) }))
vi.mock('@/api/goals', () => ({ goalsApi: { setItemGoals: vi.fn(async () => ({})) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import ItemGoalsOptions from '@/components/itemgoals/ItemGoalsOptions.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'

const stubs = { GuideWho: { template: '<div class="gw-stub" />' } }
const mountIt = () => mount(ItemGoalsOptions, { global: { stubs } })

describe('what goes with the item goals on My plan', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    loggedIn.value = false
    selectedProfile.value = null
  })

  it('asks for a name only when signed out with nobody chosen, and only with item goals', async () => {
    expect(mountIt().find('.igo').exists()).toBe(false)
    useItemGoals().add('twisted-bow', null, 'test')
    const w = mountIt()
    expect(w.find('.gw-stub').exists()).toBe(true)
    expect(w.text()).toContain('Drop rates are from the OSRS Wiki')
    loggedIn.value = true
    selectedProfile.value = { username: 'tester' }
    await w.vm.$nextTick()
    expect(w.find('.gw-stub').exists()).toBe(false)
  })
})
