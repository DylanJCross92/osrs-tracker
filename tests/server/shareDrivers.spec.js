import { describe, expect, it } from 'vitest'
import { sharedKindOf, summarizeDrivers } from '../../server/src/utils/shareDrivers.js'
import { shareFromEvent } from '../../src/utils/shareEvents.js'

let n = 0
const person = (kind, over = {}) => ({ pk: `v:${++n}`, kind, fresh: true, first: '2026-12-10T10:00:00Z', last: '2026-12-10T10:20:00Z', interacted: true, pages: 4, ms: 60_000, back: false, eligible: true, shared: false, signedUp: false, claimed: false, ...over })
const share = (pk, name, method = 'copy_link') => ({ pk, name, method, n: 1 })

describe('which kinds of shared content bring people in', () => {
  it('credits new visitors, sign-ups and claims to the kind of link they opened, most new visitors first', () => {
    const out = summarizeDrivers({
      people: [person('wrapped', { signedUp: true, claimed: true }), person('wrapped'), person('wrapped', { fresh: false }), person('record', { signedUp: true })],
    })
    expect(out.kinds.map((k) => [k.kind, k.visitors, k.fresh, k.signups, k.claimed])).toEqual([['wrapped', 3, 2, 1, 1], ['record', 1, 1, 1, 0]])
    expect(out.totals).toMatchObject({ visitors: 4, fresh: 3, signups: 2, claimed: 1 })
  })

  it('measures how active the new ones are: came back, pages each, typical time and who shared in turn', () => {
    const out = summarizeDrivers({
      people: [
        person('wrapped', { pages: 2, ms: 30_000, back: true }),
        person('wrapped', { pages: 9, ms: 120_000, shared: true }),
        person('wrapped', { pages: 4, ms: 3_600_000, eligible: false }),
        person('wrapped', { fresh: false, pages: 500, ms: 9_000_000, back: true }),
      ],
    })
    expect(out.kinds[0]).toMatchObject({ fresh: 3, cameBack: { n: 1, of: 2 }, pages: 5, ms: 120_000, sharedOn: 1 })
  })

  it('keeps new visitors who did not come from a share apart, to compare with', () => {
    const out = summarizeDrivers({ people: [person(null, { pages: 7 }), person(null, { fresh: false }), person('goal')] })
    expect(out.others).toMatchObject({ fresh: 1, pages: 7 })
    expect(out.totals.fresh).toBe(1)
  })

  it('leaves out a browser that opened the page and left at once, but never an account', () => {
    const gone = { interacted: false, last: '2026-12-10T10:00:03Z' }
    const out = summarizeDrivers({ shipAt: '2026-11-01T00:00:00Z', people: [person('wrapped', gone), person('wrapped', { ...gone, pk: 'a:5' })] })
    expect(out.kinds[0].visitors).toBe(1)
  })

  it('counts each person sharing once per kind, with how many days they were on the site', () => {
    const out = summarizeDrivers({
      shareEvents: [share('a:1', 'wrapped_share'), share('a:1', 'wrapped_share', 'download'), share('v:abc', 'wrapped_share', 'x'), share('a:1', 'record_share'), share(null, 'wrapped_share'), share('a:2', 'wrapped_share', 'opened')],
      shareRows: [{ kind: 'wrapped', detail: 'link', n: 3 }, { kind: 'wrapped', detail: 'image', n: 2 }, { kind: 'record', detail: 'link', n: 1 }, { kind: 'nonsense', detail: 'link', n: 9 }],
      activeDays: new Map([['a:1', 6], ['v:abc', 1]]),
    })
    const wrapped = out.kinds.find((k) => k.kind === 'wrapped')
    expect(wrapped).toMatchObject({ sharers: 2, sharerDays: 3.5, shares: 5, methods: { link: 3, image: 2, social: 0 } })
    expect(out.kinds.find((k) => k.kind === 'record')).toMatchObject({ sharers: 1, shares: 1 })
    expect(out.totals).toMatchObject({ sharers: 2, shares: 6 })
  })

  it('says nothing for kinds nobody shared or opened', () => {
    expect(summarizeDrivers({}).kinds).toEqual([])
  })

  it('reads the same events as a share that the share buttons count', () => {
    for (const method of ['copy_link', 'copy_message', 'download', 'download_image', 'copy_image', 'x', 'reddit', 'native']) {
      expect(sharedKindOf('plan_share', method)).toBe('plan')
      expect(shareFromEvent('plan_share', { method })?.kind).toBe('plan')
    }
    expect(sharedKindOf('calc_share', null)).toBe('calculator')
    expect(sharedKindOf('wrapped_share', 'opened')).toBe('')
    expect(sharedKindOf('spa_page_view', 'copy_link')).toBe('')
  })
})
