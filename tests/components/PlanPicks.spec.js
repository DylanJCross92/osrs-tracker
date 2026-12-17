// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PlanPicks from '@/components/planner/PlanPicks.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'

const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const goal = (skill, currentXp, targetXp) => ({ skill, currentXp, targetXp })

describe('the plan says what it is for', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
  })

  it('lists each quest with the levels the plan trains, the skills picked and the items chased', () => {
    useItemGoals().add('twisted-bow', null, 'test')
    const goals = [goal('Attack', 0, 101_333), goal('Smithing', 0, 1_000_000), goal('Magic', 0, 2_000_000)]
    const live = [goal('Attack', 101_333, 101_333), goals[1], goals[2]]
    const w = mount(PlanPicks, { props: { picks: { quests: ['dragon-slayer-ii'], skills: ['Attack'], items: ['twisted-bow', 'fire-cape'] }, goals, liveGoals: live }, global: { stubs } })
    expect(w.text()).toContain('Dragon Slayer II')
    // one line a quest, with its levels closed until asked for
    expect(w.find('details').element.open).toBe(false)
    expect(w.find('summary').text()).toContain('skills to train')
    expect(w.find('[aria-label="Levels for Dragon Slayer II"]').text()).toContain('Smithing 70')
    expect(w.find('.pks-kind.is-skills').text()).toContain('Attack to 50')
    expect(w.find('.pks-kind.is-skills li').classes()).toContain('done')
    // the fire cape was taken off the list since, so it is not listed
    expect(w.findAll('.pks-name b').map((b) => b.text())).toEqual(['Twisted bow'])
  })
})
