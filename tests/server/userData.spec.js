import { describe, it, expect } from 'vitest'
import { sanitizeUserData, cleanResolutions, RESOLUTION_PRESETS, RESOLUTION_STRATEGIES, MAX_PLANS, MAX_SET, MAX_WATCH } from '../../server/src/utils/userData.js'
import { PRESETS, STRATEGIES } from '../../src/utils/resolutions.js'

const T = '2026-11-10T12:00:00.000Z'

describe('sanitizeUserData', () => {
  it('keeps valid plans, newest first, and drops bad ones', () => {
    const out = sanitizeUserData({
      plans: { value: [{ id: 'p_1', name: 'Old', updatedAt: '2026-01-01T00:00:00Z', goals: [] }, { id: 'p_2', name: 'New', updatedAt: T, goals: [] }, { id: 'bad id!', name: 'x' }, { name: 'no id' }, 'junk'], updatedAt: T },
    })
    expect(out.plans.value.map((p) => p.id)).toEqual(['p_2', 'p_1'])
    expect(out.plans.updatedAt).toBe(T)
  })
  it('caps plan count and plan size', () => {
    const many = Array.from({ length: MAX_PLANS + 10 }, (_, i) => ({ id: `p_${i}`, name: 'n', updatedAt: T, goals: [] }))
    expect(sanitizeUserData({ plans: { value: many, updatedAt: T } }).plans.value).toHaveLength(MAX_PLANS)
    const huge = [{ id: 'p_big', name: 'big', updatedAt: T, blob: 'x'.repeat(30_000) }]
    expect(sanitizeUserData({ plans: { value: huge, updatedAt: T } }).plans.value).toEqual([])
  })
  it('only accepts a planner state with goals and a sane size', () => {
    expect(sanitizeUserData({ planner: { value: { goals: [], hoursPerDay: 2 }, updatedAt: T } }).planner.value.hoursPerDay).toBe(2)
    expect(sanitizeUserData({ planner: { value: { nope: 1 }, updatedAt: T } }).planner).toBeUndefined()
    expect(sanitizeUserData({ planner: { value: { goals: [], blob: 'x'.repeat(70_000) }, updatedAt: T } }).planner).toBeUndefined()
  })
  it('cleans recents and sets', () => {
    const out = sanitizeUserData({
      recents: { value: [{ username: 'sedz', displayName: 'sedz' }, { username: 'SEDZ' }, { username: 'bad<name>' }], updatedAt: T },
      cheered: { value: ['a:b', 'a:b', '', 5, 'x'.repeat(100)], updatedAt: T },
      dismissed: { value: Array.from({ length: MAX_SET + 20 }, (_, i) => `k${i}`), updatedAt: T },
    })
    expect(out.recents.value).toEqual([{ username: 'sedz', displayName: 'sedz' }])
    expect(out.cheered.value).toEqual(['a:b'])
    expect(out.dismissed.value).toHaveLength(MAX_SET)
  })
  it('ignores unknown keys and junk input', () => {
    expect(sanitizeUserData({ evil: { value: 1 }, plans: 'x' })).toEqual({})
    for (const bad of [null, undefined, 5, 'x', []]) expect(sanitizeUserData(bad)).toEqual({})
  })
  it('keeps requirement answers with valid ids and values only', () => {
    const out = sanitizeUserData({
      requirements: { value: { 'quest:monkey-madness-ii': 'have', 'equipment:toxic-blowpipe': 'missing', 'unlock:ancient-magicks': 'unknown', 'quest:x': 'maybe', 'BAD ID': 'have', 'quest:y': 7 }, updatedAt: T },
    })
    expect(out.requirements.value).toEqual({ 'quest:monkey-madness-ii': 'have', 'equipment:toxic-blowpipe': 'missing', 'unlock:ancient-magicks': 'unknown' })
    expect(sanitizeUserData({ requirements: { value: ['x'], updatedAt: T } })).toEqual({})
  })
})

describe('watched items', () => {
  it('keeps item addresses in order without repeats, and drops anything else', () => {
    const out = sanitizeUserData({ watch: { value: ['dragon-bones', 'law-rune', 'dragon-bones', 'Bad Name', '', 5, 'ring-of-dueling-8'], updatedAt: T } })
    expect(out.watch.value).toEqual(['dragon-bones', 'law-rune', 'ring-of-dueling-8'])
  })
  it('caps the list and ignores a value that is not a list', () => {
    const many = Array.from({ length: MAX_WATCH + 20 }, (_, i) => `item-${i}`)
    expect(sanitizeUserData({ watch: { value: many, updatedAt: T } }).watch.value).toHaveLength(MAX_WATCH)
    expect(sanitizeUserData({ watch: { value: 'dragon-bones', updatedAt: T } }).watch).toBeUndefined()
  })
})

describe('planner profile (the Smart Planner answers)', () => {
  it('keeps the known choices and drops anything else', () => {
    const out = sanitizeUserData({ plannerProfile: { value: { members: false, goal: 'money', hours: 3.2, gp: 'rich', experience: 'veteran', iron: true, evil: '<script>', goalx: 1 }, updatedAt: '2026-01-01T00:00:00Z' } })
    expect(out.plannerProfile.value).toEqual({ members: false, goal: 'money', hours: 3, gp: 'rich', experience: 'veteran', iron: true })
  })
  it('ignores an unknown choice and a value that is not an object', () => {
    expect(sanitizeUserData({ plannerProfile: { value: { goal: 'nope', gp: 'lots', experience: 'god', hours: 99 } } }).plannerProfile.value).toEqual({ hours: 24 })
    expect(sanitizeUserData({ plannerProfile: { value: { goal: 'afk' } } }).plannerProfile.value.goal).toBe('afk')
    expect(sanitizeUserData({ plannerProfile: { value: { goal: 'hardcore' } } }).plannerProfile.value.goal).toBe('hardcore')
    expect(sanitizeUserData({ plannerProfile: { value: 'x' } }).plannerProfile).toBeUndefined()
    expect(sanitizeUserData({ plannerProfile: { value: [1] } }).plannerProfile).toBeUndefined()
  })
})

describe('planner preferences (hours a day)', () => {
  it('keeps the hours on a half hour step between 0.5 and 24', () => {
    expect(sanitizeUserData({ plannerPrefs: { value: { hours: 3.2 }, updatedAt: '2026-01-01T00:00:00Z' } }).plannerPrefs.value).toEqual({ hours: 3 })
    expect(sanitizeUserData({ plannerPrefs: { value: { hours: 99 } } }).plannerPrefs.value).toEqual({ hours: 24 })
    expect(sanitizeUserData({ plannerPrefs: { value: { hours: 0 } } }).plannerPrefs.value).toEqual({ hours: 0.5 })
  })
  it('drops anything else and a value that is not an object', () => {
    expect(sanitizeUserData({ plannerPrefs: { value: { hours: 'lots', evil: '<script>' } } }).plannerPrefs.value).toEqual({})
    // The quest tracker's Quick set-up being dismissed is kept, and only as a plain true.
    expect(sanitizeUserData({ plannerPrefs: { value: { trackerSetupHidden: true } } }).plannerPrefs.value).toEqual({ trackerSetupHidden: true })
    expect(sanitizeUserData({ plannerPrefs: { value: { trackerSetupHidden: 'yes' } } }).plannerPrefs.value).toEqual({})
    expect(sanitizeUserData({ plannerPrefs: { value: 4 } }).plannerPrefs).toBeUndefined()
    // Ironman is kept, and so are the settings of each profile (by lower-case name, bad names and values dropped).
    expect(sanitizeUserData({ plannerPrefs: { value: { members: false, iron: true } } }).plannerPrefs.value).toEqual({ members: false, iron: true })
    // The kind of account: a fixed list of builds and ironman kinds, nothing else kept.
    expect(sanitizeUserData({ plannerPrefs: { value: { build: 'skiller', iron: true, ironKind: 'hardcore' } } }).plannerPrefs.value).toEqual({ iron: true, build: 'skiller', ironKind: 'hardcore' })
    expect(sanitizeUserData({ plannerPrefs: { value: { build: 'wizard', ironKind: '<b>' } } }).plannerPrefs.value).toEqual({})
    const withProfiles = sanitizeUserData({ plannerPrefs: { value: { profiles: { 'alt one': { build: 'pure', members: false, ironKind: 'group' }, 'alt two': { build: 'nope' } } } } }).plannerPrefs.value
    expect(withProfiles.profiles).toEqual({ 'alt one': { members: false, build: 'pure', ironKind: 'group' } })
    expect(sanitizeUserData({ plannerProfile: { value: { build: 'zerker', ironKind: 'ultimate', iron: true } } }).plannerProfile.value).toEqual({ iron: true, build: 'zerker', ironKind: 'ultimate' })
    expect(
      sanitizeUserData({
        plannerPrefs: { value: { hours: 2, profiles: { 'Iron Zez': { members: true, iron: true, hours: 3.3 }, 'bad<name>': { iron: true }, main: { hours: 'lots' }, alt: { evil: 1 } } } },
      }).plannerPrefs.value,
    ).toEqual({ hours: 2, profiles: { 'iron zez': { members: true, iron: true, hours: 3.5 } } })
    expect(sanitizeUserData({ plannerPrefs: { value: [4] } }).plannerPrefs).toBeUndefined()
  })
})

describe('sanitizeUserData: quick tools', () => {
  it('keeps a valid state and drops what does not belong', () => {
    const out = sanitizeUserData({
      tools: {
        value: {
          tool: 'timers',
          pins: [{ path: '/quests', label: 'Quests' }, { path: 'https://evil.example', label: 'x' }, { path: '//evil.example', label: 'x' }, { path: '/quests', label: 'dup' }],
          timers: [{ id: 'herbs', label: 'Herb patch', endsAt: '2026-11-30T10:00:00Z' }, { id: 'Bad Id', label: 'x', endsAt: '2026-11-30T10:00:00Z' }, { id: 'x', label: 'y', endsAt: 'soon' }],
        },
        updatedAt: T,
      },
    })
    expect(out.tools.value.tool).toBe('timers')
    expect(out.tools.value.pins).toEqual([{ path: '/quests', label: 'Quests' }])
    expect(out.tools.value.timers).toEqual([{ id: 'herbs', label: 'Herb patch', endsAt: '2026-11-30T10:00:00.000Z' }])
  })
  it('falls back to the first tool and caps the lists', () => {
    const out = sanitizeUserData({
      tools: { value: { tool: 'nope', pins: Array.from({ length: 40 }, (_, i) => ({ path: `/p/${i}`, label: 'x' })), timers: Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, label: 'x', endsAt: T })) }, updatedAt: T },
    })
    expect(out.tools.value.tool).toBe('xp')
    expect(out.tools.value.pins).toHaveLength(12)
    expect(out.tools.value.timers).toHaveLength(12)
  })
  it('ignores a value that is not an object', () => {
    expect(sanitizeUserData({ tools: { value: 'junk', updatedAt: T } }).tools).toBeUndefined()
    expect(sanitizeUserData({ tools: { value: [], updatedAt: T } }).tools).toBeUndefined()
  })
  it('keeps the chosen tool order and hidden tools, and never hides every tool', () => {
    const ok = sanitizeUserData({ tools: { value: { order: ['pinned', 'xp', 'nope'], hidden: ['prices', 'prices', 'nope'], tool: 'xp' }, updatedAt: T } }).tools.value
    expect(ok.order).toEqual(['pinned', 'xp', 'combat', 'prices', 'quests', 'timers', 'players'])
    expect(ok.hidden).toEqual(['prices'])
    const all = sanitizeUserData({ tools: { value: { hidden: ['xp', 'combat', 'prices', 'quests', 'timers', 'players', 'pinned'] }, updatedAt: T } }).tools.value
    expect(all.hidden).toHaveLength(6)
    expect(all.hidden).not.toContain('xp')
    expect(all.tool).toBe('xp')
  })
})

describe('item goals', () => {
  it('keeps well-formed goals, one per item, and cleans the numbers and dates', () => {
    const out = sanitizeUserData({
      itemGoals: {
        value: [
          { id: 'twisted-bow', addedAt: T, gotAt: null, startKc: 12, kills: null },
          { id: 'twisted-bow', addedAt: T },
          { id: 'Bad Id', addedAt: T },
          { id: 'abyssal-whip', addedAt: 'not a date', gotAt: T, startKc: -4, kills: '250' },
          'junk',
        ],
        updatedAt: T,
      },
    })
    expect(out.itemGoals.value).toEqual([
      { id: 'twisted-bow', addedAt: T, gotAt: null, startKc: 12, kills: null },
      { id: 'abyssal-whip', addedAt: null, gotAt: T, startKc: null, kills: 250 },
    ])
  })
  it('limits the list and ignores a value that is not a list', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ id: `item-${i}`, addedAt: T }))
    expect(sanitizeUserData({ itemGoals: { value: many, updatedAt: T } }).itemGoals.value).toHaveLength(60)
    expect(sanitizeUserData({ itemGoals: { value: 'twisted-bow', updatedAt: T } }).itemGoals).toBeUndefined()
  })
})

describe('custom methods', () => {
  it('keeps a clean list and cleans the rest', async () => {
    const { sanitizeUserData } = await import('../../server/src/utils/userData.js')
    const value = [
      { id: 'm_abc', skill: 'Mining', name: ' My   iron!! spot ', xpPerHour: 45_000.6, gpPerHour: -20_000, addedAt: '2026-12-23T10:00:00Z' },
      { id: 'm_abc', skill: 'Mining', name: 'Same id', xpPerHour: 5 },
      { id: 'm_def', skill: 'Mining', name: 'MY IRON SPOT', xpPerHour: 5 },
      { id: 'm_ghi', skill: 'Nonsense', name: 'Bad skill', xpPerHour: 5 },
      { id: 'm_jkl', skill: 'Fishing', name: 'No rate', xpPerHour: 0 },
      { id: 'm_mno', skill: 'Fishing', name: 'Too fast', xpPerHour: 10_000_001 },
      { id: 'bad id', skill: 'Fishing', name: 'Bad id', xpPerHour: 5 },
      { id: 'm_pqr', skill: 'Fishing', name: 'Unpriced', xpPerHour: 9000, gpPerHour: 'x' },
    ]
    const out = sanitizeUserData({ customMethods: { value, updatedAt: '2026-12-23T10:00:00Z' } })
    expect(out.customMethods.value).toEqual([
      { id: 'm_abc', skill: 'Mining', name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000, addedAt: '2026-12-23T10:00:00.000Z' },
      { id: 'm_pqr', skill: 'Fishing', name: 'Unpriced', xpPerHour: 9000, gpPerHour: null, addedAt: null },
    ])
  })
  it('keeps at most 40, and ignores anything that is not a list', async () => {
    const { sanitizeUserData, MAX_CUSTOM_METHODS } = await import('../../server/src/utils/userData.js')
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, skill: 'Mining', name: `Spot ${i}`, xpPerHour: 1000 }))
    expect(sanitizeUserData({ customMethods: { value: many } }).customMethods.value).toHaveLength(MAX_CUSTOM_METHODS)
    expect(sanitizeUserData({ customMethods: { value: 'x' } }).customMethods).toBeUndefined()
  })
})

describe('saved resolutions', () => {
  it('knows the same presets and training styles as the page', () => {
    expect(RESOLUTION_PRESETS).toEqual(PRESETS.map((p) => p.id))
    expect(RESOLUTION_STRATEGIES).toEqual(STRATEGIES.map((s) => s.token))
  })

  it('keeps the goals, hours, style, link and what the page said, and drops what is not ours', () => {
    const out = cleanResolutions({
      ids: ['max-cape', 'skill:Slayer@2027-06-01', 'goal:Mining:13034431', 'item:twisted-bow:10', 'max-cape', 'skill:Nope', 'rm -rf', 'item:../x'],
      hoursPerWeek: 15.4,
      ordered: true,
      strategy: 'cheap',
      year: 2027,
      name: 'Zezima',
      query: 'u=Zezima&r=max-cape,s-slayer.20270601&h=15',
      summary: { headline: 'All of it\n fits.', pace: '15 h a week', rows: [{ title: 'Max cape', when: 'By Mar 2027', tone: 'fits' }, { title: '', when: 'x' }, { title: 'Odd', when: 'y', tone: 'weird' }] },
    })
    expect(out.ids).toEqual(['max-cape', 'skill:Slayer@2027-06-01', 'goal:Mining:13034431', 'item:twisted-bow:10'])
    expect(out).toMatchObject({ hoursPerWeek: 15, ordered: true, strategy: 'cheap', discord: true, year: 2027, name: 'Zezima', query: 'u=Zezima&r=max-cape,s-slayer.20270601&h=15' })
    expect(out.summary.headline).toBe('All of it fits.')
    expect(out.summary.rows).toEqual([{ title: 'Max cape', when: 'By Mar 2027', tone: 'fits' }, { title: 'Odd', when: 'y', tone: 'fits' }])
  })

  it('lets the owner turn Discord off, and falls back to safe defaults', () => {
    expect(cleanResolutions({ ids: ['all-90'], discord: false }).discord).toBe(false)
    expect(cleanResolutions({ ids: ['all-90'], hoursPerWeek: 9999, strategy: 'x', query: '<script>' })).toEqual({ ids: ['all-90'], hoursPerWeek: 10, ordered: false, strategy: 'fast', discord: true })
  })

  it('is nothing without a goal, and is taken from the account data under its own key', () => {
    expect(cleanResolutions({ ids: ['nope'] })).toBeNull()
    expect(cleanResolutions('x')).toBeNull()
    const out = sanitizeUserData({ resolutions: { value: { ids: ['max-cape'] }, updatedAt: '2026-12-27T10:00:00Z' } })
    expect(out.resolutions.value.ids).toEqual(['max-cape'])
    expect(sanitizeUserData({ resolutions: { value: { ids: [] }, updatedAt: '2026-12-27T10:00:00Z' } })).toEqual({})
  })
})
