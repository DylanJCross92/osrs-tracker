import { describe, expect, it } from 'vitest'
import { completeOverall } from '../../server/src/services/osrsHiscores.service.js'

const skills = {
  Attack: { level: 1, xp: 0, rank: null },
  Prayer: { level: 55, xp: 180104, rank: null },
  Thieving: { level: 60, xp: 288154, rank: 1565078 },
  Hunter: { level: 88, xp: 4643270, rank: 309394 },
}

describe('completeOverall', () => {
  it('works the total out from the skills when the hiscores leave the overall unranked', () => {
    const out = completeOverall({ level: 0, xp: 0, rank: null }, skills)
    expect(out).toEqual({ level: 1 + 55 + 60 + 88, xp: 180104 + 288154 + 4643270, rank: null })
  })

  it('never changes a real overall', () => {
    const real = { level: 1500, xp: 99_000_000, rank: 1234 }
    expect(completeOverall(real, skills)).toBe(real)
  })

  it('keeps a rank it was given', () => {
    const out = completeOverall({ level: 0, xp: 0, rank: 77 }, skills)
    expect(out.rank).toBe(77)
    expect(out.xp).toBe(5_111_528)
  })

  it('leaves an account with no xp at zero', () => {
    const none = { level: 0, xp: 0, rank: null }
    expect(completeOverall(none, { Attack: { level: 1, xp: 0, rank: null } })).toEqual({ level: 1, xp: 0, rank: null })
  })

  it('only raises the part that is too low', () => {
    const out = completeOverall({ level: 500, xp: 0, rank: null }, skills)
    expect(out.level).toBe(500)
    expect(out.xp).toBe(5_111_528)
  })
})
