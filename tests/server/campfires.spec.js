import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { PHRASES, buildFires, campersFor, fireGains, gainsBetween, phraseText, stageOf } from '../../server/src/utils/campfires.js'
import { CampfireError, getCampfires, getFire, getFireCard, getKept, getResult, invalidateCampfires, sayAtFire, warmHands } from '../../server/src/services/campfires.service.js'
import { campfireHeadline, renderCampfireCardPng, renderCampfireResultPng } from '../../server/src/services/cardImage.service.js'
import { BASELINE_CUTOFF_SQL, baselineJoinSql, listPlayers } from '../../server/src/services/players.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const skill = (xp, level = 70) => ({ xp, level })
const row = (id, name, skills, baseSkills, extra = {}) => ({ id, username: name.toLowerCase(), displayName: name, badge: null, claimed: false, skills, baseSkills, ...extra })

describe('how big a fire is', () => {
  it('grows from ember to campfire to bonfire, saying how far the next size is', () => {
    expect(stageOf(500_000)).toMatchObject({ key: 'ember', toGo: 1_500_000, pct: 25 })
    expect(stageOf(2_000_000)).toMatchObject({ key: 'campfire', toGo: 8_000_000, pct: 0 })
    expect(stageOf(12_000_000)).toMatchObject({ key: 'bonfire', next: null, toGo: 0, pct: 100 })
  })
})

describe('who is at the fires', () => {
  const rows = [
    row(1, 'Alpha', { Mining: skill(1500, 12), Fishing: skill(900) }, { Mining: skill(1000, 11), Fishing: skill(900) }, { claimed: true }),
    row(2, 'Beta', { Mining: skill(5000) }, { Mining: skill(3000) }),
    // No state from before today, and a skill that went down: neither counts as XP gained.
    row(3, 'Gamma', { Mining: skill(8000), Fishing: skill(10) }, { Fishing: skill(20) }),
  ]
  const built = buildFires(rows, ['Mining', 'Fishing'])

  it('lights a fire only for skills with XP today, with the campers by XP', () => {
    expect(built.players).toBe(2)
    expect(built.fires.map((f) => [f.skill, f.xp])).toEqual([['Mining', 2500]])
    expect(built.fires[0].campers.map((c) => [c.displayName, c.gain])).toEqual([
      ['Beta', 2000],
      ['Alpha', 500],
    ])
    expect(built.fires[0].campers[1]).toMatchObject({ level: 12, startLevel: 11, claimed: true })
  })

  it('finds the viewer wherever they sit, whatever the capitals', () => {
    const { campers, you } = campersFor(built.fires[0].campers, 'ALPHA', 1)
    expect(campers.map((c) => c.place)).toEqual([1])
    expect(you).toMatchObject({ displayName: 'Alpha', place: 2 })
    expect(campersFor(built.fires[0].campers, 'nobody').you).toBeNull()
    expect(fireGains(built.fires, 'alpha')).toEqual({ Mining: 500 })
    expect(fireGains(built.fires, '')).toEqual({})
  })

  it('works out what arrived between two readings, the biggest first', () => {
    const later = buildFires(
      [row(1, 'Alpha', { Mining: skill(1800, 12), Fishing: skill(1900) }, { Mining: skill(1000, 11), Fishing: skill(900) }), row(2, 'Beta', { Mining: skill(5000) }, { Mining: skill(3000) })],
      ['Mining', 'Fishing'],
    )
    expect(gainsBetween(built.fires, later.fires)).toEqual([
      { skill: 'Fishing', username: 'alpha', displayName: 'Alpha', gain: 1000 },
      { skill: 'Mining', username: 'alpha', displayName: 'Alpha', gain: 300 },
    ])
    expect(gainsBetween(later.fires, later.fires)).toEqual([])
  })

  it('knows only the set phrases', () => {
    expect(phraseText(PHRASES[0].key)).toBe(PHRASES[0].text)
    expect(phraseText('buy gold')).toBeNull()
  })
})

describe('the day baseline the fires share with the player lists', () => {
  it('still gives every window its own start when the lists build them all at once', async () => {
    pool.query.mockReset().mockResolvedValue({ rows: [] })
    await listPlayers()
    const sql = pool.query.mock.calls[0][0]
    for (const cutoff of Object.values(BASELINE_CUTOFF_SQL)) expect(sql).toContain(`captured_at < ${cutoff}`)
    expect(sql).not.toMatch(/captured_at < \d/)
    expect(['day', 'week'].map(baselineJoinSql).join('')).not.toMatch(/captured_at < \d/)
  })
})

describe('the fires service', () => {
  const players = [
    { id: 1, username: 'alpha', display_name: 'Alpha', badge: null, claimed: false, skills: { Mining: skill(3_000_000) }, base_skills: { Mining: skill(500_000) } },
  ]
  let writes

  beforeEach(() => {
    writes = []
    invalidateCampfires()
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql, params) => {
      // Finished days: nothing written for yesterday until closeDay writes it, then one kept fire.
      if (sql.includes('SELECT 1 FROM campfire_days')) return { rows: [] }
      if (sql.includes('FROM campfire_days')) return { rows: [{ skill: 'Mining', xp: '9000000', campers: 3, keeper_gain: '4000000', username: 'alpha', display_name: 'Alpha' }] }
      if (sql.includes('FROM players p')) return { rows: players }
      if (/^\s*(INSERT|DELETE)/.test(sql)) {
        writes.push({ sql, params })
        return { rows: [], rowCount: 1 }
      }
      if (sql.includes('GROUP BY skill')) return { rows: [{ skill: 'Mining', n: 4 }] }
      if (sql.includes('count(*)')) return { rows: [{ n: 4 }] }
      if (sql.includes('FROM profile_claims')) return { rows: [{ player_id: 9 }] }
      if (sql.includes('FROM campfire_says')) return { rows: [{ phrase: 'gains', created_at: new Date(0), visitor_hash: 'me', username: null, display_name: null }] }
      return { rows: [], rowCount: 0 }
    })
  })

  it('closes yesterday once, keeping who put the most on each fire, and shows it', async () => {
    const out = await getCampfires()
    const saved = writes.filter((w) => w.sql.includes('INSERT INTO campfire_days'))
    expect(saved).toHaveLength(1)
    expect(saved[0].params.slice(1)).toEqual([['Mining'], [2_500_000], [1], [1], [2_500_000]])
    expect(out.yesterday.fires[0]).toEqual({ skill: 'Mining', xp: 9_000_000, count: 3, keeper: { username: 'alpha', displayName: 'Alpha', gain: 4_000_000 } })
    expect((await getFire('Mining')).keeper.displayName).toBe('Alpha')
    expect((await getFire('Cooking')).keeper).toBeNull()
    expect((await getKept('alpha')).fires).toEqual([{ skill: 'Mining', gain: 4_000_000 }])
    expect(writes.filter((w) => w.sql.includes('INSERT INTO campfire_days'))).toHaveLength(1)
  })

  it('lists the lit fires with their warms and what the viewer put on them', async () => {
    const out = await getCampfires({ me: 'Alpha' })
    expect(out.players).toBe(1)
    expect(out.fires).toMatchObject([{ skill: 'Mining', xp: 2_500_000, count: 1, warms: 4, stage: { key: 'campfire' } }])
    expect(out.mine).toEqual({ Mining: 2_500_000 })
    expect(out.phrases).toEqual(PHRASES)
  })

  it('opens one fire by name in any case, an unlit one included', async () => {
    const fire = await getFire('mining', { me: 'alpha', visitor: 'me' })
    expect(fire).toMatchObject({ skill: 'Mining', count: 1, warmed: false, you: { place: 1 } })
    expect(fire.says).toEqual([{ text: 'Nice gains', at: new Date(0), username: null, who: 'A visitor', mine: true }])
    expect(await getFire('Cooking')).toMatchObject({ xp: 0, count: 0, campers: [], you: null })
    await expect(getFire('Dungeoneering')).rejects.toMatchObject({ status: 404 })
  })

  it('refuses anything but a set phrase, and names a speaker only when signed in', async () => {
    await expect(sayAtFire('Mining', 'buy gold', 'v')).rejects.toBeInstanceOf(CampfireError)
    expect(writes).toHaveLength(0)
    await sayAtFire('Mining', 'gz', 'v')
    expect(writes.at(-1).params.slice(1)).toEqual(['Mining', 'v', 'gz', null])
    await sayAtFire('Mining', 'gz', 'v', 5)
    expect(writes.at(-1).params.at(-1)).toBe(9)
  })

  it('warms hands, and takes it back', async () => {
    expect(await warmHands('Mining', 'v')).toEqual({ warms: 4, warmed: true })
    expect(writes.at(-1).sql).toContain('INSERT INTO campfire_warms')
    expect(await warmHands('Mining', 'v', false)).toEqual({ warms: 4, warmed: false })
    expect(writes.at(-1).sql).toContain('DELETE FROM campfire_warms')
  })

  it('gives the share picture the fire and the player, and draws it', async () => {
    const data = await getFireCard('Mining', 'alpha')
    expect(data.you).toEqual({ displayName: 'Alpha', gain: 2_500_000, place: 1 })
    expect(campfireHeadline(data)).toBe('The Mining campfire is burning')
    expect((await getFireCard('Mining', 'nobody')).you).toBeNull()
    const png = await renderCampfireCardPng(data)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
  })
})

describe('how a finished day ended', () => {
  const fire = (name, xp, keeperId, who) => ({ skill: name, xp: String(xp), campers: 40, keeper_id: keeperId, keeper_gain: '1000000', username: who?.toLowerCase() ?? null, display_name: who ?? null })
  beforeEach(() => {
    pool.query.mockReset()
    pool.query.mockImplementation(async (sql, params) => {
      if (sql.includes('to_char(day')) {
        // The same keeper on the 3rd and 2nd, somebody else on the 1st.
        return { rows: [{ day: '2026-03-03', keeper_id: 1 }, { day: '2026-03-02', keeper_id: 1 }, { day: '2026-03-01', keeper_id: 2 }] }
      }
      if (sql.includes('FROM campfire_days d')) return { rows: params[0] === '2026-03-03' ? [fire('Mining', 9_000_000, 1, 'Alpha'), fire('Magic', 5_000_000, 1, 'Alpha'), fire('Cooking', 4_000_000, 2, 'Beta'), fire('Fishing', 3_000_000, null)] : [] }
      return { rows: [] }
    })
  })

  it('names the biggest fire’s keeper, their run, how many fires they took and what came next', async () => {
    const out = await getResult('2026-03-03')
    expect(out).toMatchObject({ skill: 'Mining', biggest: true, streak: 2, kept: 2, keeperId: 1, keeper: { displayName: 'Alpha', gain: 1_000_000 }, stage: { key: 'campfire' } })
    expect(out.others.map((f) => f.skill)).toEqual(['Magic', 'Cooking', 'Fishing'])
  })

  it('tells one fire’s own story when asked, whatever the case', async () => {
    const out = await getResult('2026-03-03', 'cooking')
    expect(out).toMatchObject({ skill: 'Cooking', biggest: false, streak: 0, kept: 1, keeper: { displayName: 'Beta' } })
    expect(out.others.map((f) => f.skill)).toEqual(['Mining', 'Magic', 'Fishing'])
  })

  it('has nothing for a day still burning, one never recorded, an unlit fire or a made-up date', async () => {
    for (const [day, name] of [['2999-01-01'], ['2026-02-01'], ['2026-03-03', 'Sailing'], ['yesterday'], ['2026-99-99']]) await expect(getResult(day, name)).rejects.toMatchObject({ status: 404 })
  })

  it('draws it, with or without a keeper', async () => {
    for (const name of ['', 'fishing']) {
      const png = await renderCampfireResultPng(await getResult('2026-03-03', name))
      expect(png.subarray(1, 4).toString()).toBe('PNG')
    }
  })
})
