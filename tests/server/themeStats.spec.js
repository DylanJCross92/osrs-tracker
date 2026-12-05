import { describe, expect, it } from 'vitest'
import { summarizeThemes } from '../../server/src/utils/themeStats.js'

const ev = (name, person, extra = {}) => ({ name, person, theme: null, mode: null, from: null, ...extra })

describe('theme statistics', () => {
  it('counts who wears what, and different people at each step', () => {
    const s = summarizeThemes({
      claimed: 9,
      wearing: [{ username: 'a', theme: 'plum' }, { username: 'b', theme: 'skill99:Mining' }, { username: 'c', theme: 'plum' }],
      events: [
        ev('theme_try_open', 'v1'),
        ev('theme_try_open', 'v1'),
        ev('theme_try_open', 'v2'),
        ev('profile_theme_open', 'a7'),
        ev('theme_try', 'v1', { theme: 'skill99:Mining', mode: 'try' }),
        ev('theme_try', 'v1', { theme: 'skill99:Mining', mode: 'try' }),
        ev('theme_try', 'a7', { theme: 'plum', mode: 'owner' }),
        ev('theme_try', null, { theme: 'plum', mode: 'try' }),
        ev('theme_try_claim', 'v1'),
        ev('claim_started', 'v1', { from: 'theme_try' }),
        ev('claim_started', 'v9'),
        ev('profile_theme', 'a7', { theme: 'plum' }),
        ev('profile_theme', 'a8', { theme: 'classic' }),
      ],
    })
    expect([s.wearing, s.claimed]).toEqual([3, 9])
    expect(s.worn).toEqual([{ theme: 'plum', n: 2 }, { theme: 'skill99:Mining', n: 1 }])
    expect(s.tried).toEqual({ people: 2, visitors: 1, owners: 1 })
    expect(s.steps.map((x) => x.people)).toEqual([3, 2, 1, 1, 1])
    expect(s.triedThemes).toEqual([{ theme: 'plum', n: 1 }, { theme: 'skill99:Mining', n: 1 }])
  })

  it('is all noughts before anyone has done anything', () => {
    const s = summarizeThemes({ claimed: 0, wearing: [], events: [] })
    expect(s.tried).toEqual({ people: 0, visitors: 0, owners: 0 })
    expect(s.steps.every((x) => x.people === 0)).toBe(true)
  })
})
