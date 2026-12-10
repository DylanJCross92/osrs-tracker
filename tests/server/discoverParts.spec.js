import { describe, it, expect, vi } from 'vitest'
import { discoverFeed, discoverHero, discoverSkill, partBody, slimDiscover, slimWithTop } from '../../server/src/utils/discoverParts.js'
import { withSkills } from '@/composables/useDiscoverSkills'

const gain = (xp) => (xp ? { xp, topSkill: 'Mining', topSkillXp: xp, topSkills: [{ skill: 'Mining', xp }] } : null)
const player = (id, week, extra = {}) => ({
  id,
  username: `p${id}`,
  displayName: `P${id}`,
  mode: 'main',
  badge: null,
  claimed: false,
  overallLevel: 100,
  combatLevel: 3,
  overallXp: 1000,
  capturedAt: 'x',
  highest: { skill: 'Mining', level: 50 },
  gains: { h24: null, day: gain(0), week: gain(week), month: gain(week) },
  skillGains: { h24: {}, day: {}, week: week ? { Mining: week } : {}, month: week ? { Mining: week } : {} },
  skillLevels: { Mining: { level: 50, xp: 101333 }, Cooking: { level: 1, xp: 0 } },
  ...extra,
})
const full = { generatedAt: 'now', trackedTotal: 3, activity: [{ id: 'a' }], olderActivity: [{ id: 'b' }], recentlyTracked: [], insights: {}, players: [player(1, 500), player(2, 900), player(3, 0)] }

describe('the parts of Discover', () => {
  it('slim leaves out the per-skill figures, keeps top skills for the leader only, and names the busiest skill', () => {
    const slim = slimDiscover(full)
    expect(slim.topSkillWeek).toBe('Mining')
    expect(slim.activity).toBe(full.activity)
    expect(slim.players[0]).not.toHaveProperty('skillLevels')
    expect(slim.players[0]).not.toHaveProperty('skillGains')
    expect(slim.players[0].gains.week).toEqual({ xp: 500, topSkill: 'Mining', topSkillXp: 500 })
    expect(slim.players[1].gains.week.topSkills).toHaveLength(1)
    expect(slim.players[2].gains).toEqual({})
  })

  it('slim with the top skill carries the busiest skill so no second request is needed', () => {
    const slim = slimWithTop(full)
    expect(slim.topSkill).toEqual(discoverSkill(full, 'Mining'))
    expect(slim.players).toEqual(slimDiscover(full).players)
    expect(slimWithTop({ ...full, players: [player(1, 0)] }).topSkill).toBeUndefined()
  })

  it('the feed is only what an open page asks for again', () => {
    expect(Object.keys(discoverFeed(full))).toEqual(['generatedAt', 'trackedTotal', 'activity', 'olderActivity', 'recentlyTracked'])
  })

  it('the hero is the top numbers and the top gainer, and falls back to a longer stretch on a quiet day', () => {
    const hero = discoverHero({ ...full, topGainer: { username: 'p2', days: 3 } })
    expect(hero).toMatchObject({ trackedTotal: 3, totalToday: 0, totalWeek: 1400, active: { count: 2, label: '7 days' }, topGainer: { username: 'p2', days: 3 } })
    expect(hero.spotlight).toEqual({ period: 'week', xp: 900, topSkills: [{ skill: 'Mining', xp: 900 }], p: { username: 'p2', displayName: 'P2', badge: null, claimed: false, combatLevel: 3 } })
    const today = discoverHero({ ...full, players: [player(1, 500, { gains: { h24: gain(40), day: gain(0), week: gain(500), month: gain(500) } }), player(2, 900)] })
    expect(today).toMatchObject({ totalToday: 40, active: { count: 1, label: '24 hours' } })
    expect(today.spotlight.period).toBe('h24')
    expect(discoverHero({ ...full, players: [player(3, 0)] }).spotlight).toBeNull()
  })

  it('a skill put back onto the slim players reads the same as the whole payload', () => {
    const merged = withSkills(slimDiscover(full).players, { Mining: discoverSkill(full, 'Mining') })
    expect(merged[0].skillLevels.Mining).toEqual({ level: 50, xp: 101333 })
    expect(merged[1].skillGains.week.Mining).toBe(900)
    expect(merged[2].skillGains.week.Mining).toBeUndefined()
  })

  it('turns a part into JSON once per payload', () => {
    const make = vi.fn(discoverFeed)
    const a = partBody(full, 'feed', make)
    expect(partBody(full, 'feed', make)).toBe(a)
    expect(make).toHaveBeenCalledTimes(1)
    expect(partBody({ ...full, generatedAt: 'later' }, 'feed', make).etag).not.toBe(a.etag)
  })
})
