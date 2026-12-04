import { describe, it, expect } from 'vitest'
import { standingInList, standingShown } from '../../src/utils/claimStanding'

const until = '2026-12-07T11:02:09.390Z'
const player = { username: 'itsluke', displayName: 'itsLuke' }

describe('whether a profile page is behind on the account’s claim', () => {
  it('reads the same from the claim list and from the page', () => {
    expect(standingInList('ItsLuke', { pending: [{ player }] })).toBe(standingShown({ claimed: false, mine: 'pending' }))
    expect(standingInList('itsluke', { profiles: [player], provisional: [{ player, provisionalUntil: until }] })).toBe(standingShown({ claimed: true, mine: 'owner', provisionalUntil: until }))
    expect(standingInList('itsluke', { profiles: [player] })).toBe(standingShown({ claimed: true, mine: 'owner' }))
    expect(standingInList('someone', { profiles: [player] })).toBe(standingShown({ claimed: true, mine: 'taken' }))
  })

  it('differs once temporary access has been given, extended or made permanent', () => {
    const temporary = { profiles: [player], provisional: [{ player, provisionalUntil: until }] }
    expect(standingInList('itsluke', temporary)).not.toBe(standingShown({ mine: 'pending' }))
    expect(standingInList('itsluke', temporary)).not.toBe(standingShown({ mine: 'owner', provisionalUntil: '2026-12-04T11:02:09.390Z' }))
    expect(standingInList('itsluke', { profiles: [player] })).not.toBe(standingShown({ mine: 'owner', provisionalUntil: until }))
  })
})
