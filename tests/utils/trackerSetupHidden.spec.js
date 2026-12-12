import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

vi.mock('@/composables/useQuestRows', () => ({ useQuestRows: () => ({ readyCount: { value: 0 } }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: { value: null } }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: vi.fn() }) }))

const PREFS = 'tickgains-planner-prefs-v1'
// The preference modules keep their state at module level, so each test starts from fresh ones.
async function load(prefs, tab = 'next') {
  vi.resetModules()
  localStorage.clear()
  if (prefs) localStorage.setItem(PREFS, JSON.stringify(prefs))
  const { default: TrackerPanel } = await import('@/components/tracker/TrackerPanel.vue')
  return mount(TrackerPanel, {
    props: { tab },
    global: { stubs: { Teleport: true, TrackerSuggest: true, QuestGoals: true, QuestsTab: { template: '<div class="quests-real" />' }, DiariesTab: { template: '<div class="diaries-real" />' }, RouterLink: { template: '<a><slot /></a>' } } },
  })
}

describe('Set up (Quick set-up and the character line)', () => {
  beforeEach(() => localStorage.clear())

  it('reminds a first visit, with nothing ticked, that it is there', async () => {
    const w = await load()
    expect(w.find('.trk-nudge').exists()).toBe(true)
    expect(w.find('.tpre').exists()).toBe(false)
  })

  it('opens from the reminder and from the tab bar, with the shortcuts and the character in one window', async () => {
    const w = await load()
    await w.find('.trk-nudge .btn-ghost').trigger('click')
    expect(w.find('.tsu-card').exists()).toBe(true)
    expect(w.find('.tpre').exists()).toBe(true)
    expect(w.find('.trc').exists()).toBe(true)
    // Not dismissable from in here: closing it is enough.
    expect(w.find('.tpre-dismiss').exists()).toBe(false)
    await w.find('.tsu-card .share-modal-header .btn-text').trigger('click')
    expect(w.find('.tsu-card').exists()).toBe(false)
    await w.find('.tsw-set').trigger('click')
    expect(w.find('.tsu-card').exists()).toBe(true)
  })

  it('hides the reminder for good, keeps the choice with the other preferences, and keeps the Set up button', async () => {
    const w = await load({ members: false })
    await w.find('.trk-nudge .btn-text').trigger('click')
    await nextTick()
    expect(w.find('.trk-nudge').exists()).toBe(false)
    // Saved next to the other preferences (which are what is sent to the account), without losing them.
    expect(JSON.parse(localStorage.getItem(PREFS))).toEqual({ members: false, trackerSetupHidden: true })
    expect(w.find('.tsw-set').exists()).toBe(true)
  })

  it('stays hidden on the next visit', async () => {
    const w = await load({ trackerSetupHidden: true })
    expect(w.find('.trk-nudge').exists()).toBe(false)
  })

  it('only shows the reminder on Next up', async () => {
    const w = await load(null, 'quests')
    expect(w.find('.trk-nudge').exists()).toBe(false)
  })
})
