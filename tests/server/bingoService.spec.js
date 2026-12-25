// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { enqueueClanEvent } from '../../server/src/services/clanEvents.service.js'
import { assignPlayer, cancelBingo, createBingo, scoreEvent, tickTile, untickTile } from '../../server/src/services/bingo.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn() } }))
vi.mock('../../server/src/services/osrsHiscores.service.js', () => ({ SKILL_NAMES: ['Overall', 'Attack', 'Mining', 'Slayer'] }))
vi.mock('../../server/src/services/competitions.service.js', () => ({
  CompetitionError: class extends Error {
    constructor(message, status = 400) {
      super(message)
      this.status = status
    }
  },
  refreshPlayer: vi.fn(async () => true),
}))
vi.mock('../../server/src/services/leaderboard.service.js', () => ({ listActivityBoards: vi.fn(async () => ({ activities: [{ name: 'Zulrah' }] })) }))
vi.mock('../../server/src/services/clanEvents.service.js', () => ({ enqueueClanEvent: vi.fn(async () => true) }))

const EV = { id: 5, clan_id: 7, title: 'Winter', mode: 'team', size: 3, status: 'running', ends_at: new Date(Date.now() + 1e7) }
const tile = (id, position, over) => ({ id, event_id: 5, position, kind: 'manual', name: '', target: 0, note: `Tile ${id}`, ...over })
const TILES = [tile(1, 0, { kind: 'activity', name: 'Zulrah', target: 10, note: '' }), tile(2, 1, { kind: 'skill_xp', name: 'Mining', target: 1000, note: '' }), tile(3, 2)]
const BASE = { skills: { Mining: 5000 }, levels: { Mining: 60 }, activities: { Zulrah: 0 } }

let existing
let members
let snaps
let acts
function wire() {
  pool.query.mockReset()
  pool.query.mockImplementation(async (sql, params) => {
    if (sql.includes('FROM bingo_tiles WHERE event_id')) return { rows: TILES }
    if (sql.includes('SELECT id, name FROM bingo_teams')) return { rows: [{ id: 10, name: 'Red' }, { id: 11, name: 'Blue' }] }
    if (sql.includes('SELECT team_id, player_id, baseline FROM bingo_team_members')) return { rows: members }
    if (sql.includes('FROM bingo_progress p JOIN bingo_tiles')) return { rows: existing }
    if (sql.includes('FROM snapshots')) return { rows: snaps }
    if (sql.includes('FROM activity_snapshots')) return { rows: acts }
    return { rows: [], rowCount: 1, params }
  })
}
const writes = () => pool.query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO bingo_progress'))

beforeEach(() => {
  enqueueClanEvent.mockClear()
  existing = []
  members = [
    { team_id: 10, player_id: 1, baseline: BASE },
    { team_id: 11, player_id: 2, baseline: BASE },
  ]
  snaps = [
    { player_id: 1, skills: { Mining: { xp: 5400, level: 60 } } },
    { player_id: 2, skills: { Mining: { xp: 5000, level: 60 } } },
  ]
  acts = [{ player_id: 1, activities: { Zulrah: [12, 100] } }, { player_id: 2, activities: { Zulrah: [3, 100] } }]
  wire()
})

describe('counting a running bingo', () => {
  it('saves progress, marks a finished tile done and tells Discord once', async () => {
    const fresh = await scoreEvent(EV)
    expect(fresh).toEqual([{ tileId: 1, teamId: 10 }])
    const byKey = Object.fromEntries(writes().map(([, p]) => [`${p[0]}:${p[1]}`, p]))
    expect(byKey['1:10'].slice(2)).toEqual([12, true])
    expect(byKey['1:11'].slice(2)).toEqual([3, false])
    expect(byKey['2:10'].slice(2)).toEqual([400, false])
    expect(byKey['2:11']).toBeUndefined() // nothing gained, nothing written
    expect(enqueueClanEvent).toHaveBeenCalledTimes(1)
    expect(enqueueClanEvent.mock.calls[0].slice(0, 3)).toEqual([7, 'bingo_tile', expect.objectContaining({ team: 'Red', tile: '10 Zulrah kills' })])
    expect(enqueueClanEvent.mock.calls[0][3]).toBe('btile:1:10')
  })

  it('writes nothing when nothing changed, and never re-announces a done tile', async () => {
    existing = [
      { tile_id: 1, team_id: 10, progress: 12, done_at: new Date() },
      { tile_id: 1, team_id: 11, progress: 3, done_at: null },
      { tile_id: 2, team_id: 10, progress: 400, done_at: null },
    ]
    wire()
    expect(await scoreEvent(EV)).toEqual([])
    expect(writes()).toHaveLength(0)
    expect(enqueueClanEvent).not.toHaveBeenCalled()
  })

  it('does not count a player whose starting numbers have not been taken', async () => {
    members = [{ team_id: 10, player_id: 1, baseline: null }, { team_id: 11, player_id: 2, baseline: BASE }]
    wire()
    await scoreEvent(EV)
    expect(writes().some(([, p]) => p[1] === 10)).toBe(false)
  })

  it('adds teammates together', async () => {
    members = [{ team_id: 10, player_id: 1, baseline: BASE }, { team_id: 10, player_id: 2, baseline: BASE }, { team_id: 11, player_id: 3, baseline: BASE }]
    snaps = [1, 2, 3].map((id) => ({ player_id: id, skills: { Mining: { xp: 5000, level: 60 } } }))
    acts = [{ player_id: 1, activities: { Zulrah: [6, 1] } }, { player_id: 2, activities: { Zulrah: [5, 1] } }, { player_id: 3, activities: { Zulrah: [1, 1] } }]
    wire()
    const fresh = await scoreEvent(EV)
    expect(fresh).toEqual([{ tileId: 1, teamId: 10 }])
    expect(writes().find(([, p]) => p[0] === 1 && p[1] === 10)[1].slice(2)).toEqual([11, true])
  })
})

describe('ticking manual tiles', () => {
  const clan = { id: 7 }
  const user = { id: 100 }
  function wireTick(event = EV, over = {}) {
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM bingo_events WHERE id')) return { rows: event ? [event] : [] }
      if (sql.includes('FROM bingo_tiles WHERE id')) return { rows: [over.tile || TILES[2]] }
      if (sql.includes('FROM bingo_teams WHERE id')) return { rows: [{ id: 10, name: 'Red' }] }
      if (sql.includes('INSERT INTO bingo_progress')) return { rowCount: over.inserted ?? 1, rows: [] }
      return { rows: [], rowCount: 0 }
    })
  }
  it('ticks a manual tile and tells Discord', async () => {
    wireTick()
    await tickTile(clan, user, 5, 3, 10, 'https://i.imgur.com/x.png')
    const insert = pool.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO bingo_progress'))
    expect(insert[1]).toEqual([3, 10, 100, 'https://i.imgur.com/x.png'])
    expect(enqueueClanEvent.mock.calls[0].slice(0, 3)).toEqual([7, 'bingo_tile', expect.objectContaining({ team: 'Red', tile: 'Tile 3', kind: 'manual' })])
  })
  it('does not announce a tile that was already ticked', async () => {
    wireTick(EV, { inserted: 0 })
    await tickTile(clan, user, 5, 3, 10, '')
    expect(enqueueClanEvent).not.toHaveBeenCalled()
  })
  it('refuses an auto tile, a bad link, a bingo that is not running and one that is not this clan\'s', async () => {
    wireTick(EV, { tile: TILES[0] })
    await expect(tickTile(clan, user, 5, 1, 10, '')).rejects.toMatchObject({ status: 409 })
    wireTick()
    await expect(tickTile(clan, user, 5, 3, 10, 'http://nope.example')).rejects.toMatchObject({ status: 400 })
    wireTick({ ...EV, status: 'scheduled' })
    await expect(tickTile(clan, user, 5, 3, 10, '')).rejects.toMatchObject({ status: 409 })
    wireTick(null)
    await expect(tickTile(clan, user, 5, 3, 10, '')).rejects.toMatchObject({ status: 404 })
  })
  it('only takes back a manual tick', async () => {
    wireTick()
    await untickTile(clan, 5, 3, 10)
    const del = pool.query.mock.calls.find(([sql]) => sql.startsWith('DELETE FROM bingo_progress'))
    expect(del[0]).toContain("source = 'manual'")
    expect(del[1]).toEqual([3, 10, 5])
  })
})

describe('cancelling and moving players', () => {
  const clan = { id: 7 }
  it('cancels a bingo that is not over', async () => {
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql) => (sql.includes('FROM bingo_events WHERE id') ? { rows: [EV] } : { rows: [], rowCount: 1 }))
    await cancelBingo(clan, 5)
    expect(pool.query.mock.calls.some(([sql]) => sql.includes("SET status = 'cancelled'"))).toBe(true)
  })
  it('refuses to cancel one that has finished', async () => {
    pool.query.mockReset()
    pool.query.mockImplementation(async () => ({ rows: [{ ...EV, status: 'finished' }] }))
    await expect(cancelBingo(clan, 5)).rejects.toMatchObject({ status: 409 })
  })
  it('does not move players in a solo bingo or a finished one', async () => {
    pool.query.mockReset()
    pool.query.mockImplementation(async () => ({ rows: [{ ...EV, mode: 'solo' }] }))
    await expect(assignPlayer(clan, 5, 'zezima', 10)).rejects.toMatchObject({ status: 409 })
    pool.query.mockImplementation(async () => ({ rows: [{ ...EV, status: 'finished' }] }))
    await expect(assignPlayer(clan, 5, 'zezima', 10)).rejects.toMatchObject({ status: 409 })
  })
  it('refuses someone who is not in the clan', async () => {
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql) => (sql.includes('FROM bingo_events WHERE id') ? { rows: [EV] } : { rows: [] }))
    await expect(assignPlayer(clan, 5, 'stranger', 10)).rejects.toMatchObject({ status: 404 })
  })
})

describe('creating a bingo', () => {
  const clan = { id: 7 }
  const user = { id: 100 }
  const hours = (h) => new Date(Date.now() + h * 3_600_000).toISOString()
  const body = (over = {}) => ({
    title: 'Winter bingo',
    mode: 'team',
    size: 3,
    startsAt: hours(2),
    endsAt: hours(50),
    tiles: Array.from({ length: 9 }, (_, i) => ({ kind: 'manual', note: `Do thing ${i}` })),
    teams: [{ name: 'Red', players: ['a'] }, { name: 'Blue', players: ['b'] }],
    ...over,
  })
  function wireCreate(open = 0, clanMembers = [{ id: 1, username: 'a', display_name: 'A' }, { id: 2, username: 'b', display_name: 'B' }]) {
    const client = { query: vi.fn(async (sql) => (sql.includes('INSERT INTO bingo_events') ? { rows: [{ id: 9, clan_id: 7, size: 3, mode: 'team', status: 'scheduled' }] } : { rows: [{ id: 50 }] })), release: vi.fn() }
    pool.connect.mockResolvedValue(client)
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql) => (sql.includes('count(*)') ? { rows: [{ n: open }] } : { rows: clanMembers }))
    return client
  }
  it('creates the event, its tiles, teams and players in one transaction', async () => {
    const client = wireCreate()
    const ev = await createBingo(clan, user, body())
    expect(ev.id).toBe(9)
    const sqls = client.query.mock.calls.map(([sql]) => sql.trim().split(' ').slice(0, 3).join(' '))
    expect(sqls[0]).toBe('BEGIN')
    expect(sqls.filter((s) => s === 'INSERT INTO bingo_tiles')).toHaveLength(9)
    expect(sqls.filter((s) => s === 'INSERT INTO bingo_teams')).toHaveLength(2)
    expect(sqls.filter((s) => s === 'INSERT INTO bingo_team_members')).toHaveLength(2)
    expect(sqls.at(-1)).toBe('COMMIT')
    expect(client.release).toHaveBeenCalled()
  })
  it('makes a team of one for every member of a solo bingo', async () => {
    const client = wireCreate()
    await createBingo(clan, user, body({ mode: 'solo', teams: undefined }))
    expect(client.query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO bingo_teams'))).toHaveLength(2)
  })
  it('refuses players who are not in the clan, too many bingos, and bad boards', async () => {
    wireCreate()
    await expect(createBingo(clan, user, body({ teams: [{ name: 'Red', players: ['a'] }, { name: 'Blue', players: ['ghost'] }] }))).rejects.toThrow(/ghost is not in this clan/)
    wireCreate(3)
    await expect(createBingo(clan, user, body())).rejects.toMatchObject({ status: 409 })
    wireCreate()
    await expect(createBingo(clan, user, body({ size: 9 }))).rejects.toMatchObject({ status: 400 })
    wireCreate(0, [{ id: 1, username: 'a', display_name: 'A' }])
    await expect(createBingo(clan, user, body({ mode: 'solo', teams: undefined }))).rejects.toThrow(/at least two/)
  })
})
