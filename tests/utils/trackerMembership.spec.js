import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

vi.mock('@/composables/useQuestRows', () => ({ useQuestRows: () => ({ readyCount: { value: 0 } }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: { value: null } }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: vi.fn() }) }))

// The preference modules keep their state at module level, so each test starts from fresh ones.
async function load(members) {
  vi.resetModules()
  localStorage.clear()
  if (members === false) localStorage.setItem('tickgains-planner-prefs-v1', JSON.stringify({ members: false }))
  const { default: TrackerPanel } = await import('@/components/tracker/TrackerPanel.vue')
  const type = await import('@/composables/useAccountType')
  const w = mount(TrackerPanel, {
    props: { tab: 'quests' },
    global: { stubs: { TrackerSuggest: true, QuestGoals: true, QuestsTab: { name: 'QuestsTab', template: '<div class="quests-real" />' }, DiariesTab: { template: '<div class="diaries-real" />' }, RouterLink: { template: '<a><slot /></a>' } } },
  })
  return { w, type }
}

describe('the quest and diary tracker follows free-to-play or members', () => {
  beforeEach(() => localStorage.clear())

  it('a members account sees every quest and the diaries', async () => {
    const { w } = await load(true)
    expect(w.findAll('.tsw-label').map((r) => r.text())).toEqual(['Next up', 'All quests', 'Diaries'])
    expect(w.find('.tsw-tab.locked').exists()).toBe(false)
    expect(w.find('.quests-real').exists()).toBe(true)
    expect(w.text()).not.toContain('Achievement diaries are for members')
  })

  it('a free-to-play account sees the free quests, and the diaries tab cannot be opened', async () => {
    const { w } = await load(false)
    const card = w.find('.tsw-tab.locked')
    expect(card.exists()).toBe(true)
    expect(card.text()).toContain('Members only')
    expect(card.attributes('disabled')).toBeDefined()
    await card.trigger('click')
    expect(w.emitted('update:tab')).toBeUndefined()
    // Even a link to the diaries shows Next up instead.
    await w.setProps({ tab: 'diaries' })
    expect(w.find('.diaries-real').exists()).toBe(false)
    expect(w.find('#trk-tab-next').attributes('aria-selected')).toBe('true')
    // Switching to members opens them up.
    const type = await import('@/composables/useAccountType')
    type.useAccountType().setMembersPref(true)
    await nextTick()
    expect(w.find('.diaries-real').exists()).toBe(true)
  })

  it('changing membership elsewhere (the account settings) changes the tracker at once', async () => {
    const { w, type } = await load(true)
    expect(w.find('.tsw-tab.locked').exists()).toBe(false)
    type.useAccountType().setMembersPref(false)
    await nextTick()
    expect(w.find('.tsw-tab.locked').exists()).toBe(true)
  })
})
