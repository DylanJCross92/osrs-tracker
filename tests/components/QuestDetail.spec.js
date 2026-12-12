// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
const setAnswer = vi.fn()
vi.mock('@/composables/useRequirements', () => ({ useRequirements: () => ({ confirmations, setAnswer, setQuestDone: vi.fn() }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

import QuestDetail from '@/components/tracker/QuestDetail.vue'
import { useQuestRows } from '@/composables/useQuestRows'

const stubs = { PlanLevels: true, SkillReqGrid: true, MethodCards: true, QuestScrollIcon: true, RouterLink: { template: '<a><slot /></a>' } }
let wrapper
afterEach(() => wrapper?.unmount())
const rowFor = (slug) => useQuestRows().rows.value.find((r) => r.slug === slug)

describe('the quests to finish first', () => {
  it('are tiles that say what is done and what is left', () => {
    confirmations.value = { 'quest:a-taste-of-hope': 'have' }
    const r = rowFor('a-night-at-the-theatre')
    wrapper = mount(QuestDetail, { props: { r }, global: { stubs } })
    expect(wrapper.find('.qd-first-head h5').text()).toBe('Finish these quests first')
    const tiles = wrapper.findAll('.qd-need')
    expect(tiles).toHaveLength(r.prereq.length)
    expect(wrapper.find('.qd-first-count').text()).toBe(`1 of ${r.prereq.length} done`)
    const done = tiles.filter((t) => t.classes('done'))
    expect(done).toHaveLength(1)
    expect(done[0].text()).toContain('A Taste of Hope')
    expect(tiles.find((t) => !t.classes('done')).text()).toContain('Not done yet')
  })

  it('say which of them need other quests', () => {
    confirmations.value = {}
    wrapper = mount(QuestDetail, { props: { r: rowFor('a-night-at-the-theatre') }, global: { stubs } })
    const tileOf = (n) => wrapper.findAll('.qd-need').find((t) => t.find('.qd-need-text b').text() === n)
    // Only what it leans on directly: Nature Spirit needs Priest in Peril and The Restless Ghost, and nothing implied is repeated.
    expect(tileOf('Nature Spirit').find('.qd-need-deps').text()).toBe('Needs Priest in Peril, The Restless Ghost')
    const taste = tileOf('A Taste of Hope').find('.qd-need-deps').text()
    expect(taste).toContain('Darkness of Hallowvale')
    expect(taste).not.toContain('The Restless Ghost')
    expect(tileOf('The Restless Ghost').find('.qd-need-deps').exists()).toBe(false)
  })

  it('turns calm once all of them are done', () => {
    const r = rowFor('a-night-at-the-theatre')
    confirmations.value = Object.fromEntries(r.prereq.map((n) => [`quest:${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, 'have']))
    wrapper = mount(QuestDetail, { props: { r: rowFor('a-night-at-the-theatre') }, global: { stubs } })
    expect(wrapper.find('.qd-first').classes('clear')).toBe(true)
    expect(wrapper.find('.qd-first-head h5').text()).toBe('Quests needed first')
  })
})
