import { describe, expect, it } from 'vitest'
import { MENUS, sectionOf } from '@/components/nav/navMenus'
import router from '@/router'

describe('the Planner menu', () => {
  const plan = MENUS.find((m) => m.id === 'plan')

  it('has five entries, one for each question a player arrives with', () => {
    expect(plan.pages.map((p) => p.name)).toEqual(['Account Planner', 'Skill calculators', 'Quests', 'Training methods', 'Plan guides'])
  })

  it('points every entry at a real page', () => {
    for (const p of plan.pages) expect(router.hasRoute(p.to.name), p.name).toBe(true)
  })

  it('still lights the Planner tab on the pages that moved inside a hub', () => {
    for (const name of ['methods', 'guides', 'afk', 'moneyMaking', 'comparison', 'xpTable', 'questAll', 'questXp', 'questPage', 'quests']) expect(sectionOf(name), name).toBe('plan')
  })
})
