// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import PlannerView from '@/views/PlannerView.vue'
import PlannerStart from '@/components/planner/PlannerStart.vue'
import PlannerPath from '@/components/planner/PlannerPath.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { savePlan, snapshotPlan } from '@/utils/plannerTools'
import { recommendedPlans } from '@/utils/recommendedPlans'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({ playersApi: { named: vi.fn(), some: vi.fn(async () => ({ players: [] })), add: vi.fn(), snapshots: vi.fn(async () => []) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const skillsAt = (level) => Object.fromEntries(SKILL_NAMES.map((n) => [n, { level, xp: xpAtLevel(level), rank: 1 }]))
const maxed = { id: 1, username: 'maxedone', displayName: 'MaxedOne', mode: 'main', latest: { capturedAt: '2026-12-01T10:00:00Z', overallLevel: 2376, overallXp: 300_000_000, skills: skillsAt(99) }, gains: {} }

// The page's own wrappers show what is inside them; everything else stays a stand-in.
const Shell = { template: '<div><slot name="summary" /><slot /></div>' }

async function openPlanner(path = '/planner/new') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['planner', 'plannerNew', 'plannerPlan', 'plannerSkill', 'plannerEditSkill'].map((name, i) => ({ name, path: ['/planner', '/planner/new', '/planner/:id', '/planner/:id/:skill', '/planner/:id/edit/:skill'][i], component: { template: '<div />' } })).concat([{ name: 'signup', path: '/signup', component: { template: '<div />' } }, { name: 'login', path: '/login', component: { template: '<div />' } }]),
  })
  router.push(path)
  await router.isReady()
  const w = shallowMount(PlannerView, { global: { plugins: [pinia, router], stubs: { PlannerHero: Shell } } })
  await flushPromises()
  return w
}

describe('putting a name on a ready-made plan the player has already finished', () => {
  beforeEach(() => {
    localStorage.clear()
    window.scrollTo = vi.fn()
    playersApi.named.mockResolvedValue({ player: maxed, hardcore: null })
  })

  it('keeps the plan on screen, as done, instead of waiting for it for ever', async () => {
    const w = await openPlanner()
    const rec = recommendedPlans(null, 'main').find((r) => r.id === 'all-70')
    w.findComponent(PlannerStart).vm.$emit('use', rec)
    await flushPromises()
    const box = w.findComponent(PlannerPlayerBox)
    box.vm.$emit('update:username', 'MaxedOne')
    box.vm.$emit('submit')
    await flushPromises()
    expect(w.findComponent(PlannerPath).exists()).toBe(true)
    expect(w.text()).not.toContain('Loading your plan')
    const goals = w.findComponent(PlannerPath).props('goals')
    expect(goals).toHaveLength(rec.goals.length)
    expect(goals.every((g) => g.currentXp === g.targetXp)).toBe(true)
    w.unmount()
  })
})

describe('a saved plan with one skill left', () => {
  beforeEach(() => {
    localStorage.clear()
    window.scrollTo = vi.fn()
  })

  it('keeps that skill, because a plan with none has nothing to show', async () => {
    const goal = { skill: 'Attack', currentXp: 0, targetXp: xpAtLevel(70), methodId: '', quests: [], overrides: [] }
    const saved = savePlan(snapshotPlan({ goals: [goal], globalStrategy: 'auto-fast', gpValue: 2_000_000, hoursPerDay: 2 }, 'Just Attack'))
    const w = await openPlanner(`/planner/${saved.id}`)
    w.findComponent(PlannerPath).vm.$emit('remove', 'Attack')
    await flushPromises()
    expect(w.findComponent(PlannerPath).exists()).toBe(true)
    expect(w.findComponent(PlannerPath).props('goals').map((g) => g.skill)).toEqual(['Attack'])
    expect(w.findAllComponents({ name: 'ConfirmDelete' }).some((c) => c.props('open'))).toBe(false)
    w.unmount()
  })
})
