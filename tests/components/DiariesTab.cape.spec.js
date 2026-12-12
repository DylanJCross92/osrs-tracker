// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { DIARIES } from '@/data/diaries'

const confirmations = ref({})
vi.mock('@/composables/useRequirements', () => ({
  useRequirements: () => ({ confirmations, setMany: vi.fn(), diaryStats: ref({ done: 0, elites: 0, cape: false }), setDiaryDone: vi.fn() }),
}))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import DiariesTab from '@/components/tracker/DiariesTab.vue'

let wrapper
afterEach(() => wrapper?.unmount())

describe('the diary cape circles', () => {
  it('show a region that is started, and fill solid once its Elite tier is done', () => {
    const [a, b] = DIARIES
    confirmations.value = { [a.tiers[0].id]: 'have', [a.tiers[1].id]: 'have', [b.tiers[0].id]: 'have', [b.tiers[1].id]: 'have', [b.tiers[2].id]: 'have', [b.tiers[3].id]: 'have' }
    wrapper = mount(DiariesTab, { global: { stubs: { TrackerSearch: true, DiaryRegion: true } } })
    const dots = wrapper.findAll('.trk-cape-dots li')
    expect(dots).toHaveLength(DIARIES.length)
    expect(dots[0].classes()).toContain('part')
    expect(dots[0].attributes('style')).toContain('--p: 0.5')
    expect(dots[0].attributes('title')).toBe(`${a.name}: 2 of 4 tiers done`)
    expect(dots[1].classes()).toContain('on')
    expect(dots[2].classes()).not.toContain('part')
    expect(dots[2].classes()).not.toContain('on')
  })
})
