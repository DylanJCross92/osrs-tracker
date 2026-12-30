// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const player = ref(null)
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player }) }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 40 }] })) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import PlannerStart from '@/components/planner/PlannerStart.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'
import { resetPlanTray } from '@/composables/usePlanTray'
import { useRequirements } from '@/composables/useRequirements'

const stubs = { AccountSetup: true, SmartPlanner: true, TrackerLink: true, ItemGoalSuggest: true, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', async (original) => ({ ...(await original()), useRouter: () => ({ push }) }))

const mountIt = async (props = {}) => {
  const w = mount(PlannerStart, { props, global: { stubs } })
  await flushPromises()
  return w
}
const choice = (w, key) => w.find(`.pf-choice.is-${key}`)
const names = (w) => w.findAll('.pf-name').map((n) => n.text())

describe('the planner start page: one search, one list, one plan', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    resetPlanTray()
    player.value = null
  })

  it('opens on one question: four ways to start and three suggestions, no lists', async () => {
    const w = await mountIt()
    expect(w.findAll('.pf-choice').map((b) => b.text())).toEqual(['Level a skill', 'Finish a quest', 'Get an item', 'Personalized Plans'])
    expect(w.findAll('.pf-step')).toHaveLength(3)
    expect(w.findAll('.pf-row')).toHaveLength(0)
    expect(w.find('.pf-make').exists()).toBe(false)
  })

  it('opens a list under the same search and buttons, and closes it again', async () => {
    const w = await mountIt()
    await choice(w, 'quests').trigger('click')
    expect(w.findAll('.pf-choice')).toHaveLength(4)
    expect(choice(w, 'quests').attributes('aria-pressed')).toBe('true')
    expect(w.findAll('.pf-group-head h3').map((h) => h.text())).toEqual(['Recommended', 'All quests'])
    expect(w.findAll('.pf-row.is-quest.is-rec')).toHaveLength(2)
    expect(w.findAll('.pf-row.is-quest')).toHaveLength(12)
    expect(w.find('input[type="search"]').attributes('placeholder')).toBe('Search quests')
    await choice(w, 'quests').trigger('click')
    expect(w.findAll('.pf-row')).toHaveLength(0)
    expect(w.findAll('.pf-step')).toHaveLength(3)
  })

  it('adds a suggestion to the plan from the start', async () => {
    const w = await mountIt()
    await w.find('.pf-step.is-skill .pf-go').trigger('click')
    expect(w.find('.pf-make .btn').text()).toContain('Make my plan (1)')
    expect(w.find('.pf-step.is-skill .pf-go').attributes('aria-pressed')).toBe('true')
    await w.find('.pf-step.is-ready .pf-go').trigger('click')
    expect(w.emitted('use')[0][0].goals.length).toBeGreaterThan(0)
  })

  it('finds skills, quests and items from the one search', async () => {
    const w = await mountIt()
    await w.find('input[type="search"]').setValue('slayer')
    expect(names(w)).toContain('Slayer')
    expect(names(w).some((n) => n.startsWith('Dragon Slayer'))).toBe(true)
    await w.find('input[type="search"]').setValue('twisted')
    expect(names(w)).toContain('Twisted bow')
    await w.find('input[type="search"]').setValue('ready made plan')
    expect(w.findAll('.pf-row.is-ready')).toHaveLength(3)
    await w.find('button[aria-label="See all personalized plans"]').trigger('click')
    expect(w.findAll('.pf-row.is-ready').length).toBeGreaterThan(3)
    await w.find('input[type="search"]').setValue('zzzz')
    expect(w.text()).toContain('Nothing matches')
  })

  it('collects a skill and a quest, and hands them on as one plan', async () => {
    const w = await mountIt({ initialType: 'skills' })
    await w.find('button[aria-label="Add Attack"]').trigger('click')
    await choice(w, 'quests').trigger('click')
    await w.find('button[aria-label="Add Dragon Slayer II"]').trigger('click')
    expect(w.find('.pf-make .btn').attributes('title')).toBe('Attack, Dragon Slayer II')
    await w.find('.pf-make .btn').trigger('click')
    expect(w.emitted('build')[0][0]).toEqual({ skills: ['Attack'], quests: ['dragon-slayer-ii'] })
  })

  it('lists every skill with what its next milestone takes', async () => {
    const estimate = (skill) =>
      skill === 'Mining' ? { level: 99, cap: 99, target: null } : { level: 60, cap: 99, target: 70, xp: 463_000, hours: 9, netGp: -1_200_000 }
    const w = await mountIt({ initialType: 'skills', hasPlayer: true, estimate })
    expect(w.findAll('.pf-row')).toHaveLength(24)
    const row = (name) => w.findAll('.pf-row').find((r) => r.find('.pf-name').text() === name)
    expect(row('Attack').find('.pf-main small').text()).toBe('Level 60 → 70 · 463,000 XP · 5 days at 2 h/day')
    expect(row('Attack').find('.pf-fig').text()).toContain('costs 1.2M gp')
    expect(row('Mining').text()).toContain('Level 99 reached')
    expect(row('Mining').find('button').attributes('disabled')).toBeDefined()
  })

  it('leaves the days out of a milestone that fits in one day of play', async () => {
    const estimate = () => ({ level: 1, cap: 99, target: 30, xp: 13_363, hours: 8 / 60, netGp: 0 })
    const w = await mountIt({ initialType: 'skills', hasPlayer: true, hoursPerDay: 6, estimate })
    expect(w.find('.pf-row .pf-main small').text()).toBe('Level 1 → 30 · 13,363 XP')
  })

  it('suggests the closest 99, which goes into the plan as a 99', async () => {
    const estimate = (skill, to) => {
      if (to?.level === 99) return { level: 80, cap: 99, target: 99, xp: skill === 'Fishing' ? 1_000_000 : 9_000_000, hours: 14, netGp: 0 }
      return { level: 80, cap: 99, target: 90, xp: 1000, hours: skill === 'Attack' ? 1 : 20, netGp: 0 }
    }
    const w = await mountIt({ hasPlayer: true, estimate })
    const step = () => w.findAll('.pf-step').find((r) => r.find('.pf-name').text() === 'Fishing to 99')
    expect(step().find('small').text()).toContain('Your closest 99 · 1,000,000 XP')
    await step().find('.pf-go').trigger('click')
    expect(step().find('.pf-go').attributes('aria-pressed')).toBe('true')
    expect(w.find('.pf-make .btn').attributes('title')).toContain('Fishing to 99')
    await w.find('.pf-make .btn').trigger('click')
    expect(w.emitted('build')[0][0]).toEqual({ skills: ['Fishing'], quests: [], targets: { Fishing: { level: 99 } } })
    await step().find('.pf-go').trigger('click')
    expect(w.find('.pf-make').exists()).toBe(false)
  })

  it('remembers a line that was made into a plan, and offers it again under the search', async () => {
    const estimate = (skill, to) => ({ level: 75, cap: 99, target: to?.level ?? 80, xp: 5_000_000, hours: 12, netGp: 0 })
    const first = await mountIt({ hasPlayer: true, estimate })
    expect(first.find('.pf-sg-recent').exists()).toBe(false) // nothing yet
    const box = first.find('input[type="search"]')
    await box.setValue('93 ranged')
    await box.trigger('keydown.enter')
    first.unmount()

    const again = await mountIt({ hasPlayer: true, estimate })
    expect(again.findAll('.pf-sg-recent .pf-sg-row').map((b) => b.text())).toEqual(['93 ranged'])
    await again.find('.pf-sg-recent .pf-sg-row').trigger('click')
    expect(again.find('input[type="search"]').element.value).toBe('93 ranged')
    again.unmount()

    // The cross next to it takes it off the list, for good.
    const last = await mountIt({ hasPlayer: true, estimate })
    await last.find('.pf-sg-recent .suggest-del').trigger('click')
    expect(last.find('.pf-sg-recent').exists()).toBe(false)
    expect(localStorage.getItem('tickgains-planner-recent-lines-v1')).toBe('[]')
  })

  it('does not remember a line that was only typed', async () => {
    const w = await mountIt({ hasPlayer: true })
    await w.find('input[type="search"]').setValue('93 ranged')
    w.unmount()
    const again = await mountIt({ hasPlayer: true })
    expect(again.find('.pf-sg-recent').exists()).toBe(false)
  })

  it('turns a typed goal into a plan, from the button or Enter', async () => {
    const estimate = (skill, to) => ({ level: 75, cap: 99, target: to?.level ?? 80, xp: 5_000_000, hours: 12, netGp: 0 })
    const w = await mountIt({ hasPlayer: true, estimate })
    const box = w.find('input[type="search"]')
    await box.setValue('93 ranged')
    expect(w.find('.pf-goal .pf-name').text()).toBe('Ranged to 93')
    expect(w.find('.pf-goal small').text()).toContain('Level 75 → 93 · 5,000,000 XP')
    expect(w.text()).not.toContain('Nothing matches')
    await box.trigger('keydown.enter')
    expect(w.emitted('build')[0][0]).toEqual({ skills: ['Ranged'], quests: [], targets: { Ranged: { level: 93 } } })
    // The row itself does the same.
    await w.find('.pf-goal .pf-open').trigger('click')
    expect(w.emitted('build')).toHaveLength(2)
  })

  it('adds several typed goals to the plan, and says when one is already done', async () => {
    const estimate = (skill, to) => (skill === 'Magic' ? { level: 90, cap: 99, target: null } : { level: 60, cap: 99, target: to?.level ?? 70, xp: 1000, hours: 2, netGp: 0 })
    const w = await mountIt({ hasPlayer: true, estimate })
    await w.find('input[type="search"]').setValue('80 ranged 80 magic')
    expect(w.findAll('.pf-goal')).toHaveLength(2)
    expect(w.findAll('.pf-goal')[1].text()).toContain("You're already there, at level 90")
    await w.find('.pf-typed-act .btn-ghost').trigger('click')
    expect(w.find('.pf-make .btn').attributes('title')).toContain('Ranged to 80')
    expect(w.find('.pf-make .btn').attributes('title')).not.toContain('Magic')
    await w.find('.pf-typed-act .btn-ghost').trigger('click')
    expect(w.find('.pf-make').exists()).toBe(false)
  })

  it('suggests the training an item needs, and quests that pay into a typed goal', async () => {
    const estimate = (skill, to) => ({ level: 50, cap: 99, target: to?.level ?? 60, xp: 1000, hours: to?.quests ? 8 : 10, netGp: 0 })
    const w = await mountIt({ initialQuery: 'twisted bow', hasPlayer: true, estimate })
    expect(w.find('.pf-needs').text()).toBe("Needs 85 Ranged to use it (you're 50)")
    await w.find('.pf-train').trigger('click')
    expect(w.find('.pf-make .btn').attributes('title')).toContain('Ranged to 85')
    await w.find('.pf-train').trigger('click')
    expect(w.find('.pf-make').exists()).toBe(false)

    await w.find('input[type="search"]').setValue('93 ranged')
    const quests = w.findAll('.pf-helps')
    expect(quests.length).toBeGreaterThan(0)
    expect(quests[0].find('small').text()).toContain('Ranged XP')
    await quests[0].find('.pf-add').trigger('click')
    expect(w.find('.pf-goal small').text()).toContain('counts 1 quest')
    await w.find('.pf-typed-act .btn-primary').trigger('click')
    expect(w.emitted('build')[0][0].quests).toHaveLength(1)
  })

  it('adds a typed goal and every quest listed for it in one press, and takes them off again', async () => {
    const estimate = (skill, to) => ({ level: 2, cap: 99, target: to?.level ?? 60, xp: 1000, hours: 10, netGp: 0 })
    const w = await mountIt({ initialQuery: '93 prayer', hasPlayer: true, estimate })
    const quests = w.findAll('.pf-helps').length
    expect(quests).toBeGreaterThan(1)
    await w.find('.pf-all .btn').trigger('click')
    expect(w.find('.pf-all .btn').text()).toBe('All added to your plan')
    expect(w.find('.pf-make .btn').text()).toContain(`(${quests + 1})`)
    await w.find('.pf-all .btn').trigger('click')
    expect(w.find('.pf-make').exists()).toBe(false)
  })

  it('opens an item’s page from its name or row without adding it, and leaves the wiki to the arrow', async () => {
    const w = await mountIt({ initialQuery: 'twisted bow' })
    expect(w.find('.pf-row .iw-wiki').attributes('href')).toBe('https://oldschool.runescape.wiki/w/Twisted_bow')
    await w.find('.pf-row .pf-name .iw-go').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'plannerItem', params: { item: 'twisted-bow' }, state: { fromSearch: true } })
    push.mockClear()
    await w.find('.pf-row.is-item-row .pf-main small').trigger('click')
    expect(push).toHaveBeenCalledTimes(1)
    expect(useItemGoals().goals.value).toEqual([])
  })

  it('leaves finished quests out of the list, and says so when one is searched for', async () => {
    const { setAnswer, clearAnswers } = useRequirements()
    setAnswer('quest:dragon-slayer-i', 'have')
    const w = await mountIt({ initialType: 'quests' })
    expect(names(w)).not.toContain('Dragon Slayer I')
    expect(w.find('.pf-note').text()).toContain('1 completed, hidden')
    await w.find('input[type="search"]').setValue('dragon slayer i')
    const row = w.findAll('.pf-row.is-quest').find((r) => r.find('.pf-name').text() === 'Dragon Slayer I')
    expect(row.find('.pf-add').text()).toBe('Completed')
    expect(row.find('.pf-add').attributes('disabled')).toBeDefined()
    clearAnswers()
  })

  it('keeps quests with nothing to train in a closed section at the bottom', async () => {
    const w = await mountIt({ initialType: 'quests' })
    const fold = () => w.find('.pf-fold')
    expect(fold().text()).toMatch(/^No levels needed \(\d+\)$/)
    expect(fold().attributes('aria-expanded')).toBe('false')
    expect(w.findAll('.pf-row.pf-met')).toHaveLength(0)
    expect(names(w)).not.toContain('Dragon Slayer I')
    await fold().trigger('click')
    expect(names(w)).toContain('Dragon Slayer I')
    expect(w.find('.pf-row.pf-met button').exists()).toBe(false)
    await fold().trigger('click')
    expect(w.findAll('.pf-row.pf-met')).toHaveLength(0)
    // a search opens it
    await w.find('.pf-search input').setValue('dragon slayer i')
    expect(fold().attributes('aria-expanded')).toBe('true')
    expect(names(w)).toContain('Dragon Slayer I')
  })

  it('filters quests to completed or not', async () => {
    const { setAnswer, clearAnswers } = useRequirements()
    const w = await mountIt({ initialType: 'quests' })
    const pick = async (label) => {
      await w.find('.pf-filters button[aria-label="Completed or not"]').trigger('click')
      await w.findAll('.pf-filters .ssel-opt').find((o) => o.text().includes(label)).trigger('click')
    }
    expect(w.find('.pf-filters .ssel-label').text()).toBe('Not completed')
    await pick('Completed')
    expect(w.findAll('.pf-row.is-quest')).toHaveLength(0)
    expect(w.find('.pf-none').text()).toContain('No quests are marked complete yet')
    setAnswer('quest:dragon-slayer-i', 'have')
    await flushPromises()
    expect(names(w)).toEqual(['Dragon Slayer I'])
    await pick('Not completed')
    expect(names(w)).not.toContain('Dragon Slayer I')
    await pick('All quests')
    expect(names(w)).toContain('Dragon Slayer I')
    clearAnswers()
  })

  it('leads each kind with what is closest for this player, listed once', async () => {
    const hours = { Attack: 9, Fishing: 0.2, Cooking: 0.5 }
    const estimate = (s) => ({ level: 60, cap: 99, target: 70, xp: 1000, hours: hours[s] ?? 20, netGp: 0 })
    const w = await mountIt({ initialType: 'skills', hasPlayer: true, estimate })
    const rec = w.findAll('.pf-row.is-rec')
    expect(rec.map((r) => r.find('.pf-name').text())).toEqual(['Fishing', 'Cooking'])
    expect(rec[0].find('.pf-why').text()).toBe('Your quickest milestone')
    expect(names(w).filter((n) => n === 'Fishing')).toHaveLength(1)
  })

  it('recommends drops from what the player already kills', async () => {
    player.value = { id: 7, username: 'tester' }
    const w = await mountIt({ initialType: 'items', hasPlayer: true })
    const first = w.find('.pf-row.is-rec')
    expect(first.find('.pf-why').text()).toBe("You've done General Graardor 40 times")
  })

  it('puts the items in order of how hard they are to get, and back again', async () => {
    const w = await mountIt({ initialType: 'items' })
    const order = async (label) => {
      await w.findAll('.ssel-btn')[1].trigger('click')
      await w.findAll('.ssel-opt').find((o) => o.text().includes(label)).trigger('click')
    }
    const usual = names(w)
    await order('Easiest first')
    expect(w.findAll('.pf-row.is-rec')).toHaveLength(0)
    expect(w.findAll('.pf-group-head h3').map((h) => h.text())).toEqual(['Easiest first'])
    expect(w.find('.pf-row .idf').text()).toBe('Uncommon')
    await order('Hardest first')
    expect(names(w)[0]).toBe('Infernal cape')
    await order('Recommended first')
    expect(names(w)).toEqual(usual)
  })

  it('narrows the quests by difficulty, length and membership', async () => {
    const w = await mountIt({ initialType: 'quests' })
    const pick = async (i, label) => {
      await w.findAll('.ssel-btn')[i].trigger('click')
      await w.findAll('.ssel-opt').find((o) => o.text().startsWith(label)).trigger('click')
    }
    // The first dropdown is completed or not (below).
    await pick(1, 'Easy')
    await pick(2, 'Short')
    await pick(3, 'Free-to-play')
    expect(w.findAll('.pf-row.is-rec')).toHaveLength(0)
    // Novice quests ask for no levels, so they are all in the closed section.
    await w.find('.pf-fold').trigger('click')
    expect(w.findAll('.pf-row').length).toBeGreaterThan(0)
    for (const sub of w.findAll('.pf-row .pf-main small').map((n) => n.text())) expect(sub).toMatch(/^Free · Novice · (Very )?Short$/)
    await pick(1, 'Grandmaster')
    expect(w.text()).toContain('Nothing matches')
    await w.find('.pf-none button').trigger('click')
    expect(w.findAll('.pf-row.is-rec')).toHaveLength(2)
  })

  it('carries a long list on as it is scrolled', async () => {
    let seen = null
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb) {
          seen = cb
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    const w = await mountIt({ initialType: 'quests' })
    expect(w.find('.pf-sentinel').exists()).toBe(true)
    expect(w.find('.pf-more').exists()).toBe(false)
    seen([{ isIntersecting: true }])
    await flushPromises()
    expect(w.findAll('.pf-row')).toHaveLength(22)
    vi.unstubAllGlobals()
  })

  it('saves an item as a goal as soon as it is added, and takes it off again', async () => {
    const w = await mountIt({ initialType: 'items' })
    const { goals } = useItemGoals()
    expect(w.find('.pf-more').text()).toContain('more')
    await w.find('input[type="search"]').setValue('bandos chestplate')
    await w.find('button[aria-label="Add Bandos chestplate"]').trigger('click')
    expect(goals.value.map((g) => g.id)).toEqual(['bandos-chestplate'])
    // an item is a goal at once: there is no plan to make from it
    expect(w.find('.pf-make').exists()).toBe(false)
    await w.find('button[aria-label="Remove Bandos chestplate"]').trigger('click')
    expect(goals.value).toEqual([])
  })

  it('says an item is already being chased rather than offering to remove it', async () => {
    useItemGoals().add('twisted-bow', null, 'test')
    const w = await mountIt({ initialType: 'items' })
    const row = w.findAll('.pf-row').find((r) => r.text().includes('Twisted bow'))
    expect(row.find('.pf-chasing').text()).toBe('In goals')
    expect(row.find('.pf-add').exists()).toBe(false)
  })

  it('uses a ready-made plan straight away', async () => {
    const w = await mountIt({ initialType: 'plans' })
    expect(choice(w, 'plans').attributes('aria-pressed')).toBe('true')
    expect(w.findAll('.pf-row.is-ready').length).toBeGreaterThan(3)
    expect(w.findAll('.pf-row.is-ready.is-rec')).toHaveLength(1)
    await w.find('.pf-row.is-ready .pf-add').trigger('click')
    expect(w.emitted('use')[0][0].goals.length).toBeGreaterThan(0)
    await w.find('.pf-open').trigger('click')
    expect(w.emitted('open')).toHaveLength(1)
  })

  describe('commands typed into the box', () => {
    const estimate = (skill, to) => ({ level: 50, cap: 99, target: to?.level ?? 60, xp: 1_000_000, hours: 40, netGp: 0 })
    const type = async (w, text) => {
      await w.find('input[type="search"]').setValue(text)
      await flushPromises()
    }

    it('shows what it understood for a line of several kinds of goal, and makes one plan of them', async () => {
      const w = await mountIt({ hasPlayer: true, estimate })
      await type(w, '99 mining, 80 slayer, dragon slayer 2, fire cape')
      expect(w.find('.pf-cmd-read').text()).toBe('Reading this as Mining to 99 · Slayer to 80 · Quest: Dragon Slayer II · Item: Fire cape')
      expect(w.findAll('.pf-goal')).toHaveLength(2)
      // the goals have no buttons of their own: the panel's do the whole line
      expect(w.find('.pf-typed .pf-typed-act').exists()).toBe(false)
      await w.find('.pf-cmd .pf-typed-act .btn-primary').trigger('click')
      await flushPromises()
      expect(w.emitted('build')[0][0]).toMatchObject({ skills: ['Mining', 'Slayer'], quests: ['dragon-slayer-ii'], targets: { Mining: { level: 99 }, Slayer: { level: 80 } } })
    })

    it('says whether goals fit the time asked for, and offers the hours a day that would', async () => {
      const w = await mountIt({ hasPlayer: true, estimate, hoursPerDay: 2 })
      await type(w, '99 mining in 2 weeks')
      expect(w.find('.pf-cmd-list .is-short').text()).toContain('you need about 3 h a day')
      await w.find('.pf-cmd-list .btn-text').trigger('click')
      expect(w.emitted('hours')[0]).toEqual([3])
      await w.setProps({ hoursPerDay: 8 })
      expect(w.find('.pf-cmd-list .is-fit').text()).toContain('fits in 14 days')
    })

    it('applies settings typed with a goal before it makes the plan', async () => {
      const w = await mountIt({ hasPlayer: true, estimate })
      await type(w, '70 attack ironman at 6 hours a day')
      expect(w.find('.pf-cmd-list').text()).toContain('Plan for 6 h a day')
      expect(w.find('.pf-cmd-list').text()).toContain('Plan this as Ironman')
      await w.find('.pf-cmd .pf-typed-act .btn-primary').trigger('click')
      await flushPromises()
      expect(w.emitted('account')[0][0]).toEqual({ iron: true, ironKind: 'standard' })
      expect(w.emitted('hours')[0]).toEqual([6])
      expect(w.emitted('build')).toHaveLength(1)
    })

    it('applies a setting on its own', async () => {
      const w = await mountIt()
      await type(w, 'f2p')
      expect(w.find('.pf-cmd .pf-typed-act .btn-primary').text()).toBe('Apply')
      await w.find('.pf-cmd .pf-typed-act .btn-primary').trigger('click')
      await flushPromises()
      expect(w.emitted('account')[0][0]).toEqual({ members: false })
      expect(w.emitted('build')).toBeUndefined()
    })

    it('starts a money plan for the amount typed', async () => {
      const w = await mountIt({ hasPlayer: true, hoursPerDay: 4 })
      await type(w, 'make 50m')
      expect(w.find('.pf-cmd-list').text()).toContain('50M gp')
      await w.find('.pf-cmd .pf-typed-act .btn-primary').trigger('click')
      expect(w.emitted('smart')[0][0]).toMatchObject({ goal: 'money', moneyGoal: 50_000_000, hours: 4 })
    })

    it('sets the way to train for a goal', async () => {
      const seen = []
      const w = await mountIt({ hasPlayer: true, estimate: (skill, to, method) => (seen.push(method), estimate(skill, to)) })
      await type(w, '99 woodcutting teaks, 70 attack')
      expect(seen).toContain('woodcutting-teak')
      await w.find('.pf-cmd .pf-typed-act .btn-primary').trigger('click')
      await flushPromises()
      expect(w.emitted('build')[0][0]).toMatchObject({ skills: ['Woodcutting', 'Attack'], methods: { Woodcutting: 'woodcutting-teak' } })
    })

    it('lists the goals that fit a time', async () => {
      const w = await mountIt({ hasPlayer: true, hoursPerDay: 2, estimate: (skill) => ({ level: 50, cap: 99, target: 60, xp: 1000, hours: skill === 'Mining' ? 5 : 50, netGp: 0 }) })
      await type(w, 'what can I do in 10 hours')
      expect(w.findAll('.pf-group-head h3').map((h) => h.text())).toContain('Goals that fit 10 h')
      expect(names(w).filter((n) => ['Mining', 'Slayer'].includes(n))).toEqual(['Mining'])
    })

    it('lists every method that fits a loose line, and a click picks one', async () => {
      const w = await mountIt({ hasPlayer: true })
      await type(w, '99 mage bolts')
      const picks = w.findAll('.pf-pick').map((b) => b.text())
      expect(picks).toEqual(expect.arrayContaining(['Enchant ruby bolts', 'Enchant ruby dragon bolts']))
      await w.findAll('.pf-pick').find((b) => b.text() === 'Enchant ruby dragon bolts').trigger('click')
      await flushPromises()
      await new Promise((r) => setTimeout(r, 400))
      expect(w.find('.pf-pick').exists()).toBe(false)
      expect(w.find('.pf-cmd-read').text()).toContain('Enchant ruby dragon bolts')
    })

    it('explains a line it cannot do, and offers a word put right', async () => {
      const w = await mountIt()
      await type(w, 'combat 130')
      expect(w.find('.pf-cmd-problem').text()).toContain('126')
      await type(w, '99 wodcutting')
      expect(w.find('.pf-none').text()).toContain('Did you mean 99 woodcutting?')
      await w.find('.pf-mean').trigger('click')
      expect(w.find('input[type="search"]').element.value).toBe('99 woodcutting')
    })

    it('offers lines to try, and leaves plain searches and goals as they were', async () => {
      const w = await mountIt()
      await w.find('.pf-sg-try .pf-sg-row').trigger('click')
      expect(w.find('input[type="search"]').element.value).toBe('93 ranged')
      await type(w, 'dragon slayer 2')
      expect(w.find('.pf-cmd').exists()).toBe(false)
      await type(w, '93 ranged')
      expect(w.find('.pf-cmd').exists()).toBe(false)
      expect(w.find('.pf-typed-act').exists()).toBe(true)
    })
  })

  describe('quests that help', () => {
    // Mining 93 to 99 is 100 h for a million XP; any other skill is 10 h to the level asked.
    const estimate = (skill, to) => (skill === 'Mining' ? { level: 93, cap: 99, target: to?.level ?? 99, xp: 1_000_000, hours: 100, netGp: 0 } : { level: 1, cap: 99, target: to?.level ?? 50, xp: 50_000, hours: 10, netGp: 0 })
    const helpRows = (w) => w.findAll('.pf-help .pf-row').map((r) => ({ name: r.find('.pf-name').text(), fig: r.find('.pf-fig').text() }))

    it('shows each one with the time it takes in all, with the training it needs, and ranks them best first', async () => {
      const w = await mountIt({ hasPlayer: true, estimate })
      await w.find('input[type="search"]').setValue('99 mining')
      await flushPromises()
      const rows = helpRows(w)
      expect(rows.length).toBeGreaterThan(1)
      expect(rows.length).toBeLessThanOrEqual(6)
      expect(rows.every((r) => /in all|Not for your build/.test(r.fig))).toBe(true)
      expect(w.find('.pf-help .pf-row small').text()).toContain('Gives')
      // The bottom line is coloured: green for faster, red for slower, yellow for about the same.
      const verdicts = w.findAll('.pf-help .pf-fig small').map((n) => ({ text: n.text(), cls: n.classes() }))
      expect(verdicts.length).toBeGreaterThan(0)
      for (const v of verdicts) {
        if (/^Saves/.test(v.text)) expect(v.cls).toContain('profit')
        else if (/slower overall$/.test(v.text)) expect(v.cls).toContain('pf-slower')
        else expect(v.cls).toContain('pf-same')
      }
    })

    it('keeps the biggest rewards first when there is no player to weigh them for', async () => {
      const w = await mountIt()
      await w.find('input[type="search"]').setValue('99 mining')
      await flushPromises()
      expect(helpRows(w).length).toBeGreaterThan(0)
      expect(helpRows(w).every((r) => !/in all/.test(r.fig))).toBe(true)
    })
  })
})
