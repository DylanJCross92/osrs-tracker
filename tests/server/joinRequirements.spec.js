import { describe, it, expect } from 'vitest'
import { MAX_REQUIREMENTS, cleanRequirements, describeRequirement, evaluateRequirements, shapeRequirements, unmetOf } from '../../server/src/utils/joinRequirements.js'

const skills = { Attack: { level: 80 }, Strength: { level: 80 }, Defence: { level: 75 }, Hitpoints: { level: 80 }, Ranged: { level: 70 }, Prayer: { level: 60 }, Magic: { level: 70 }, Slayer: { level: 62 } }

describe('cleaning what a clan asks for', () => {
  it('keeps a good list and says whether it is strict', () => {
    const r = cleanRequirements({ enforce: true, items: [{ kind: 'total_level', target: '1500' }, { kind: 'skill_level', name: 'Slayer', target: 70 }, { kind: 'activity', name: 'Zulrah', target: 100 }, { kind: 'combat_level', target: 100 }] })
    expect(r).toEqual({ ok: true, value: { enforce: true, items: [{ kind: 'total_level', target: 1500 }, { kind: 'skill_level', name: 'Slayer', target: 70 }, { kind: 'activity', name: 'Zulrah', target: 100 }, { kind: 'combat_level', target: 100 }] } })
  })
  it('an empty list is fine and can never be strict', () => {
    expect(cleanRequirements({ items: [], enforce: true })).toEqual({ ok: true, value: { items: [], enforce: false } })
    expect(cleanRequirements(undefined)).toEqual({ ok: true, value: { items: [], enforce: false } })
  })
  it('turns away things that are not real', () => {
    expect(cleanRequirements({ items: [{ kind: 'wealth', target: 5 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'total_level', target: 99999 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'skill_level', name: 'Overall', target: 50 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'skill_level', name: 'Cooking', target: 100 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'activity', name: 'League Points', target: 5 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'activity', name: '', target: 5 }] }).ok).toBe(false)
  })
  it('does not take the same thing twice or more than the limit', () => {
    expect(cleanRequirements({ items: [{ kind: 'total_level', target: 1000 }, { kind: 'total_level', target: 1500 }] }).ok).toBe(false)
    const many = Array.from({ length: MAX_REQUIREMENTS + 1 }, (_, i) => ({ kind: 'activity', name: `Boss ${i}`, target: 1 }))
    expect(cleanRequirements({ items: many }).ok).toBe(false)
  })
})

describe('words for a requirement', () => {
  it('reads naturally', () => {
    expect(describeRequirement({ kind: 'total_level', target: 1500 })).toBe('1,500 total level')
    expect(describeRequirement({ kind: 'combat_level', target: 100 })).toBe('100 combat level')
    expect(describeRequirement({ kind: 'skill_level', name: 'Slayer', target: 70 })).toBe('70 Slayer')
    expect(describeRequirement({ kind: 'activity', name: 'Zulrah', target: 100 })).toBe('100 Zulrah kills')
    expect(describeRequirement({ kind: 'activity', name: 'Clue Scrolls (hard)', target: 50 })).toBe('50 Clue Scrolls (hard) completed')
  })
  it('shapes the stored value for the pages', () => {
    const s = shapeRequirements({ items: [{ kind: 'total_level', target: 1500 }], enforce: true })
    expect(s.items[0].text).toBe('1,500 total level')
    expect(s.enforce).toBe(true)
    expect(shapeRequirements(undefined)).toEqual({ items: [], enforce: false })
    expect(shapeRequirements({ items: [], enforce: true }).enforce).toBe(false)
  })
})

describe('how a player measures up', () => {
  const items = [{ kind: 'total_level', target: 1500 }, { kind: 'skill_level', name: 'Slayer', target: 70 }, { kind: 'activity', name: 'Zulrah', target: 100 }, { kind: 'combat_level', target: 90 }]
  it('ticks what is met and shows what the player has', () => {
    const out = evaluateRequirements(items, { overallLevel: 1650, skills, activities: { Zulrah: [140, 5000] } })
    expect(out.map((c) => [c.have, c.met])).toEqual([[1650, true], [62, false], [140, true], [out[3].have, out[3].have >= 90]])
    expect(unmetOf(out).map((c) => c.text)).toContain('70 Slayer')
  })
  it('counts an activity the player has no score in as zero, but only when activities are known', () => {
    expect(evaluateRequirements([items[2]], { overallLevel: 1000, skills, activities: {} })[0]).toMatchObject({ have: 0, met: false })
    expect(evaluateRequirements([items[2]], { overallLevel: 1000, skills, activities: null })[0]).toMatchObject({ have: null, met: null })
  })
  it('does not turn anyone away for a gap in what is known', () => {
    const out = evaluateRequirements(items, null)
    expect(out.every((c) => c.met === null)).toBe(true)
    expect(unmetOf(out)).toEqual([])
  })
})

describe('highest levels, skillers, pures and account types', () => {
  const lvl3 = { kind: 'combat_level', target: 3, max: 3 }
  const pure = { kind: 'skill_level', name: 'Defence', max: 1 }
  const low = { Attack: { level: 1 }, Strength: { level: 1 }, Defence: { level: 1 }, Hitpoints: { level: 10 }, Ranged: { level: 1 }, Prayer: { level: 1 }, Magic: { level: 1 } }

  it('takes a lowest, a highest or both, and a kind of account', () => {
    const r = cleanRequirements({ enforce: true, items: [lvl3, pure, { kind: 'total_level', max: '1500' }, { kind: 'account_type', name: 'any_ironman' }] })
    expect(r).toEqual({ ok: true, value: { enforce: true, items: [lvl3, pure, { kind: 'total_level', max: 1500 }, { kind: 'account_type', name: 'any_ironman' }] } })
  })
  it('turns away a missing number, a lowest above the highest, a highest on kills and an unknown account type', () => {
    expect(cleanRequirements({ items: [{ kind: 'total_level' }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'combat_level', target: 80, max: 60 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'combat_level', max: 2 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'skill_level', name: 'Defence', max: 100 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'activity', name: 'Zulrah', max: 5 }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'account_type', name: 'wealthy' }] }).ok).toBe(false)
    expect(cleanRequirements({ items: [{ kind: 'account_type', name: 'ironman' }, { kind: 'account_type', name: 'hardcore' }] }).ok).toBe(false)
  })
  it('allows a 1 level skill and the lowest combat level', () => {
    expect(cleanRequirements({ items: [{ kind: 'skill_level', name: 'Defence', target: 1 }, lvl3 && { kind: 'combat_level', target: 3 }] }).ok).toBe(true)
  })
  it('words them', () => {
    expect(describeRequirement(lvl3)).toBe('Exactly 3 combat level')
    expect(describeRequirement(pure)).toBe('At most 1 Defence')
    expect(describeRequirement({ kind: 'combat_level', target: 60, max: 100 })).toBe('60 to 100 combat level')
    expect(describeRequirement({ kind: 'total_level', max: 1500 })).toBe('At most 1,500 total level')
    expect(describeRequirement({ kind: 'account_type', name: 'hardcore' })).toBe('Hardcore ironman')
  })
  it('knows a level 3 skiller and a 1 Defence pure when it sees one, and turns a main away', () => {
    const skiller = evaluateRequirements([lvl3, pure], { overallLevel: 900, skills: { ...low, Mining: { level: 80 } }, activities: null })
    expect(skiller.map((c) => c.met)).toEqual([true, true])
    const main = evaluateRequirements([lvl3, pure], { overallLevel: 1800, skills, activities: null })
    expect(main.map((c) => c.met)).toEqual([false, false])
  })
  it('checks the account type, and says nothing when it is not known yet', () => {
    const items = [{ kind: 'account_type', name: 'any_ironman' }]
    expect(evaluateRequirements(items, { overallLevel: 1, accountType: 'hardcore', skills: {} })[0]).toMatchObject({ met: true, have: 'a hardcore ironman' })
    expect(evaluateRequirements(items, { overallLevel: 1, accountType: 'regular', skills: {} })[0]).toMatchObject({ met: false, have: 'a main' })
    expect(evaluateRequirements(items, { overallLevel: 1, accountType: null, skills: {} })[0]).toMatchObject({ met: null, have: null })
  })
})
