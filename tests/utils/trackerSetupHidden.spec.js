import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: vi.fn() }) }))

const PREFS = 'tickgains-planner-prefs-v1'
// The preference modules keep their state at module level, so each test starts from fresh ones.
async function load(prefs) {
  vi.resetModules()
  localStorage.clear()
  if (prefs) localStorage.setItem(PREFS, JSON.stringify(prefs))
  const { default: TrackerPanel } = await import('@/components/tracker/TrackerPanel.vue')
  return mount(TrackerPanel, {
    props: { tab: 'quests' },
    global: { stubs: { TrackerSuggest: true, QuestsTab: { template: '<div class="quests-real" />' }, DiariesTab: { template: '<div class="diaries-real" />' }, RouterLink: { template: '<a><slot /></a>' } } },
  })
}

describe('dismissing Quick set-up', () => {
  beforeEach(() => localStorage.clear())

  it('shows Quick set-up until it is dismissed', async () => {
    const w = await load()
    expect(w.find('.tpre').exists()).toBe(true)
    expect(w.find('.trk-setup-back').exists()).toBe(false)
  })

  it('hides it for good, keeps the choice with the other preferences and leaves a way back', async () => {
    const w = await load({ members: false })
    await w.find('.tpre-dismiss button').trigger('click')
    await nextTick()
    expect(w.find('.tpre').exists()).toBe(false)
    // Saved next to the other preferences (which are what is sent to the account), without losing them.
    expect(JSON.parse(localStorage.getItem(PREFS))).toEqual({ members: false, trackerSetupHidden: true })
    expect(w.find('.trk-setup-back').exists()).toBe(true)
  })

  it('stays hidden on the next visit', async () => {
    const w = await load({ trackerSetupHidden: true })
    expect(w.find('.tpre').exists()).toBe(false)
  })

  it('brings it back from the link at the foot of the page', async () => {
    const w = await load({ trackerSetupHidden: true, members: true })
    await w.find('.trk-setup-back button').trigger('click')
    await nextTick()
    expect(w.find('.tpre').exists()).toBe(true)
    expect(JSON.parse(localStorage.getItem(PREFS))).toEqual({ members: true })
  })
})
