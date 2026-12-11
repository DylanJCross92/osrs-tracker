import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('@/composables/useRouteRequirements', () => ({ useRouteRequirements: () => ({ routeMethods: ref([]) }) }))
const setQuestDone = vi.fn()
const confirmations = ref({})
const setAnswer = vi.fn((id, answer) => (confirmations.value = { ...confirmations.value, [id]: answer || 'unknown' }))
const setMany = vi.fn((patch) => (confirmations.value = { ...confirmations.value, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v || 'unknown'])) }))
vi.mock('@/composables/useDoneQuests', () => ({ useDoneQuests: () => ref(['knights-sword']) }))
vi.mock('@/composables/useRequirements', () => ({ useRequirements: () => ({ setQuestDone, confirmations, setAnswer, setMany }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import PlannerPathDetails from '@/components/planner/PlannerPathDetails.vue'

const stubs = { PlannerMaterials: true, RequirementList: true }
const plan = (over = {}) => ({ currentXp: 1_000_000, startXp: 1_000_000, targetXp: 13_034_431, remainingXp: 12_034_431, questList: [], questHours: 0, segments: [], ...over })

// Opens one part of the details by the name on its tab
const openPart = (w, name) => w.findAll('.pd-tab').find((t) => t.find('.pd-tab-label').text() === name).trigger('click')

// The row of a quest by its own name (another quest's "needs" line can mention it)
const rowFor = (w, name) => w.findAll('.pd-quests li').find((r) => r.find('b').text() === name)

describe('the details under a skill route', () => {
  it('lists quests that could be done, and ticking one changes the plan from here', async () => {
    const w = mount(PlannerPathDetails, { props: { plan: plan(), goal: { skill: 'Herblore', quests: [] } }, global: { stubs } })
    await openPart(w, 'Quests')
    expect(w.text()).toContain("Eadgar's Ruse")
    expect(w.text()).toContain('+11,000 xp')
    await rowFor(w, "Eadgar's Ruse").find('input').setValue(true)
    const patch = w.emitted('patch')[0][0]
    expect(patch.quests).toContain('eadgars-ruse')
  })
  it('explains why a quest cannot be ticked yet', async () => {
    const w = mount(PlannerPathDetails, { props: { plan: plan({ currentXp: 0, startXp: 0 }), goal: { skill: 'Woodcutting', quests: [] } }, global: { stubs } })
    await openPart(w, 'Quests')
    const locked = w.findAll('.pd-quests li.is-locked')
    expect(locked.length).toBeGreaterThan(0)
    const row = locked[0]
    expect(row.find('input').element.disabled).toBe(true)
    expect(row.attributes('tabindex')).toBe('0')
    expect(row.find('.pd-lock').attributes('role')).toBe('tooltip')
    expect(row.find('.pd-lock').text()).toContain('starts you at level 1')
  })
  it('unticks a quest that is in the plan, and can mark one as already done', async () => {
    const inPlan = plan({ questList: [{ id: 'eadgars-ruse', name: "Eadgar's Ruse", xp: 11000, minutes: 0 }] })
    const w = mount(PlannerPathDetails, { props: { plan: inPlan, goal: { skill: 'Herblore', quests: ['eadgars-ruse'] } }, global: { stubs } })
    await openPart(w, 'Quests')
    expect(rowFor(w, "Eadgar's Ruse").find('input').element.checked).toBe(true)
    await rowFor(w, "Eadgar's Ruse").find('input').setValue(false)
    expect(w.emitted('patch')[0][0].quests).toEqual([])
    const fresh = mount(PlannerPathDetails, { props: { plan: plan(), goal: { skill: 'Herblore', quests: [] } }, global: { stubs } })
    await openPart(fresh, 'Quests')
    await rowFor(fresh, "Eadgar's Ruse").find('.pd-q-done').trigger('click')
    expect(setQuestDone).toHaveBeenCalledWith("Eadgar's Ruse", true)
  })
  it('shows finished quests of the skill without offering them again', async () => {
    const w = mount(PlannerPathDetails, { props: { plan: plan(), goal: { skill: 'Smithing' } }, global: { stubs } })
    await openPart(w, 'Quests')
    expect(w.find('.pd-done-chip').text()).toContain("The Knight's Sword")
    // Not offered again, whatever else the skill has to offer
    expect(w.findAll('.pd-quests li').some((r) => r.text().includes("The Knight's Sword"))).toBe(false)
  })
  it('draws nothing when there are no quests, nothing to buy and no requirements', () => {
    // A goal that is already finished has nothing left to offer, however many quests the skill has.
    const done = plan({ currentXp: 13_034_431, startXp: 13_034_431, remainingXp: 0 })
    const w = mount(PlannerPathDetails, { props: { plan: done, goal: { skill: 'Sailing' } }, global: { stubs } })
    expect(w.find('.pd').exists()).toBe(false)
  })

  describe('XP boosts', () => {
    const open = async (skill) => {
      const w = mount(PlannerPathDetails, { props: { plan: plan(), goal: { skill } }, global: { stubs } })
      if (w.findAll('.pd-tab-label').some((t) => t.text() === 'XP boosts')) await openPart(w, 'XP boosts')
      return w
    }
    it('offers the outfit pieces and the felling axe for Woodcutting, and saves a ticked piece', async () => {
      confirmations.value = {}
      const w = await open('Woodcutting')
      expect(w.text()).toContain('Lumberjack outfit')
      expect(w.text()).toContain("Felling axe with Forester's rations")
      const boxes = w.findAll('.pd-boost input')
      await boxes[0].setValue(true)
      expect(setAnswer).toHaveBeenCalledWith('boost:lumberjack-head', 'have')
    })
    it('ticks the whole set in one go', async () => {
      confirmations.value = {}
      const w = await open('Mining')
      expect(w.text()).toContain('Prospector kit')
      await w.find('.pd-boost-set').trigger('click')
      expect(Object.keys(setMany.mock.calls.at(-1)[0])).toHaveLength(4)
      expect(w.find('.stat-gain').text()).toBe('+2.5%')
    })
    it('lists diary perks as read-only, on once the diary tier is ticked', async () => {
      confirmations.value = { 'diary:hard-fremennik-diary': 'have' }
      const w = await open('Agility')
      const perks = w.findAll('.pd-boost-perks li')
      expect(perks.some((r) => r.text().includes('Fremennik') && r.classes().includes('is-on'))).toBe(true)
      expect(perks.some((r) => r.text().includes('Desert') && !r.classes().includes('is-on'))).toBe(true)
    })
    it('previews each part on its own tab, and opens and closes just that part', async () => {
      confirmations.value = {}
      const w = mount(PlannerPathDetails, { props: { plan: plan(), goal: { skill: 'Woodcutting' } }, global: { stubs } })
      const labels = w.findAll('.pd-tab-label').map((t) => t.text())
      expect(labels).toContain('XP boosts')
      expect(labels).toContain('Quests')
      expect(w.find('.pd-body').exists()).toBe(false)
      await openPart(w, 'Quests')
      expect(w.find('.pd-quests').exists()).toBe(true)
      expect(w.find('.pd-boosts').exists()).toBe(false)
      await openPart(w, 'Quests')
      expect(w.find('.pd-body').exists()).toBe(false)
    })
    it('shows nothing for a skill with no boosts', async () => {
      const w = await open('Herblore')
      expect(w.text()).not.toContain('XP boosts')
    })
  })
})
