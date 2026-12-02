import { afterEach, describe, expect, it, vi } from 'vitest'
import { compareActivities, normalizeActivities } from '../../server/src/utils/activities.js'

describe('normalizeActivities', () => {
  it('keeps what the player has a score in, as [score, rank]', () => {
    const out = normalizeActivities([
      { name: 'Zulrah', rank: 1234, score: 560 },
      { name: 'Clue Scrolls (all)', rank: 99, score: 22 },
      { name: 'Vorkath', rank: -1, score: -1 },
      { name: 'Brutus', rank: -1, score: 0 },
      { name: 'Hespori', rank: 77, score: 3 },
    ])
    expect(out).toEqual({ Zulrah: [560, 1234], 'Clue Scrolls (all)': [22, 99], Hespori: [3, 77] })
  })
  it('drops nameless and malformed entries and tolerates a missing list', () => {
    expect(normalizeActivities([{ score: 5 }, null, { name: 'Nex', score: 'x' }, { name: '  ', score: 3 }])).toEqual({})
    expect(normalizeActivities(undefined)).toEqual({})
  })
  it('keeps any new name the hiscores add', () => {
    expect(normalizeActivities([{ name: 'A Brand New Boss', rank: 5, score: 3 }])).toEqual({ 'A Brand New Boss': [3, 5] })
  })
})

describe('compareActivities', () => {
  const prev = { Zulrah: [10, 500], Vorkath: [4, 900] }
  it('sees a changed or new score', () => {
    expect(compareActivities(prev, { Zulrah: [11, 480], Vorkath: [4, 900] })).toEqual({ scores: true, ranks: false })
    expect(compareActivities(prev, { Zulrah: [10, 500], Vorkath: [4, 900], Nex: [1, 8000] }).scores).toBe(true)
  })
  it('sees a rank-only change', () => {
    expect(compareActivities(prev, { Zulrah: [10, 450], Vorkath: [4, 900] })).toEqual({ scores: false, ranks: true })
  })
  it('sees no change, and ignores an activity that went missing', () => {
    expect(compareActivities(prev, { Zulrah: [10, 500], Vorkath: [4, 900] })).toEqual({ scores: false, ranks: false })
    expect(compareActivities(prev, { Zulrah: [10, 500] })).toEqual({ scores: false, ranks: false })
  })
  it('treats the first reading as a change', () => {
    expect(compareActivities(undefined, { Zulrah: [1, 1] }).scores).toBe(true)
  })
})

describe('recordActivities', () => {
  afterEach(() => vi.resetModules())
  async function setup(latest) {
    const calls = []
    vi.doMock('../../server/src/db.js', () => ({
      pool: {
        query: vi.fn(async (sql, args) => {
          calls.push([sql.trim().split(/\s+/).slice(0, 3).join(' '), args])
          return { rows: sql.startsWith('SELECT') && latest ? [latest] : [] }
        }),
      },
    }))
    const mod = await import('../../server/src/services/activities.service.js')
    return { ...mod, calls }
  }

  it('saves the first reading even when empty', async () => {
    const { recordActivities, calls } = await setup(null)
    expect(await recordActivities(7, {})).toEqual({ saved: true })
    expect(calls.at(-1)[0]).toBe('INSERT INTO activity_snapshots')
  })
  it('adds a row when a score changed', async () => {
    const { recordActivities, calls } = await setup({ id: 3, activities: { Zulrah: [10, 500] } })
    expect(await recordActivities(7, { Zulrah: [11, 400] })).toEqual({ saved: true })
    expect(calls.at(-1)[0]).toBe('INSERT INTO activity_snapshots')
  })
  it('updates in place when only ranks moved, and does nothing when nothing did', async () => {
    const a = await setup({ id: 3, activities: { Zulrah: [10, 500] } })
    expect(await a.recordActivities(7, { Zulrah: [10, 450] })).toEqual({ saved: false })
    expect(a.calls.at(-1)[0]).toBe('UPDATE activity_snapshots SET')
    vi.resetModules()
    const b = await setup({ id: 3, activities: { Zulrah: [10, 500] } })
    expect(await b.recordActivities(7, { Zulrah: [10, 500] })).toEqual({ saved: false })
    expect(b.calls.every(([sql]) => !sql.startsWith('UPDATE') && !sql.startsWith('INSERT'))).toBe(true)
  })
  it('skips a check that carried no activities, and never throws from the safe version', async () => {
    const { recordActivities, recordActivitiesSafe } = await setup(null)
    expect(await recordActivities(7, undefined)).toEqual({ saved: false })
    vi.resetModules()
    vi.doMock('../../server/src/db.js', () => ({ pool: { query: async () => { throw new Error('db down') } } }))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const mod = await import('../../server/src/services/activities.service.js')
    expect(await mod.recordActivitiesSafe(7, { Zulrah: [1, 1] })).toEqual({ saved: false })
    spy.mockRestore()
    void recordActivitiesSafe
  })
})

describe('fetchHiscores', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('returns the activities next to the skills', async () => {
    vi.stubGlobal('fetch', async () => ({ status: 200, ok: true, json: async () => ({ skills: [{ name: 'Overall', level: 100, xp: 5000, rank: 1 }, { name: 'Mining', level: 50, xp: 100000, rank: 2 }], activities: [{ name: 'Zulrah', rank: 9, score: 40 }, { name: 'Nex', rank: -1, score: -1 }] }) }))
    const { fetchHiscores } = await import('../../server/src/services/osrsHiscores.service.js')
    const stats = await fetchHiscores('Someone')
    expect(stats.activities).toEqual({ Zulrah: [40, 9] })
    expect(stats.skills.Mining.xp).toBe(100000)
  })
})
