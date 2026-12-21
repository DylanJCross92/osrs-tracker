import { describe, expect, it } from 'vitest'
import { describeEvent, isBackground } from '../../src/utils/describeEvent.js'

describe('describeEvent: what a person did, in plain words', () => {
  it('says what was searched for, chosen from a menu and saved', () => {
    expect(describeEvent('player_search', { player: 'DeadlyIM', source: 'planner' })).toMatchObject({ text: 'Searched for DeadlyIM', detail: 'source: planner' })
    expect(describeEvent('nav_pick', { menu: 'plan', label: 'Account Planner' }).text).toBe('Chose \u201cAccount Planner\u201d in the plan menu')
    expect(describeEvent('planner_plan_saved', { goals: 9 })).toMatchObject({ text: 'Saved a plan', detail: '9 goals' })
    expect(describeEvent('outbound_click', { host: 'discord.gg', page: 'players' })).toMatchObject({ text: 'Clicked out to discord.gg', detail: 'page: players' })
  })

  it('tells the search they chose from the suggestions appearing as they typed', () => {
    expect(describeEvent('player_search', { player: 'DeadlyIM', source: 'welcome', matches: 0 }).background).toBe(true)
    expect(describeEvent('player_search', { player: 'DeadlyIM', source: 'welcome' }).background).toBe(false)
  })

  it('still reads an event it has no sentence for', () => {
    expect(describeEvent('planner_goal_reordered', { goals: 3 })).toMatchObject({ text: 'Planner goal reordered', detail: 'goals: 3', background: false })
  })
})

describe('isBackground: what the site did by itself', () => {
  it.each(['feedback_nudge_shown', 'search_suggestions_shown', 'nav_open', 'planner_player_loaded', 'player_search_result', 'claim_pinged', 'session_resumed', 'profile_view', 'page_interacted'])('%s', (name) => {
    expect(isBackground(name)).toBe(true)
    expect(describeEvent(name, {}).background).toBe(true)
  })

  it.each(['player_search', 'nav_pick', 'planner_plan_saved', 'outbound_click', 'sign_up_click', 'sign_up', 'login', 'claim_started', 'spa_page_view'])('%s is the person', (name) => {
    expect(describeEvent(name, {}).background).toBeFalsy()
  })
})
