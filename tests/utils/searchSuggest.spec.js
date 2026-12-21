import { describe, expect, it } from 'vitest'
import { EXAMPLES, didYouMean, distance } from '@/utils/searchSuggest'
import { parseCommand } from '@/utils/searchCommands'
import { searchIntent } from '@/utils/searchIntent'
import { parseTypedGoals } from '@/utils/typedGoals'

describe('things to try', () => {
  it('are all understood by the box', () => {
    for (const line of EXAMPLES) expect(parseTypedGoals(line) || searchIntent(line) || parseCommand(line), line).toBeTruthy()
  })
})

describe('did you mean', () => {
  it('counts a swapped pair of letters as one slip', () => {
    expect(distance('woodcutting', 'wodcutting')).toBe(1)
    expect(distance('slayer', 'slyaer')).toBe(1)
  })

  it('puts right a mistyped skill, a mode and a name', () => {
    expect(didYouMean('99 wodcutting')).toBe('99 woodcutting')
    expect(didYouMean('93 rangd')).toBe('93 ranged')
    expect(didYouMean('afk traning')).toBe('afk training')
    expect(didYouMean('dragn slayer ii')).toBe('dragon slayer ii')
    expect(didYouMean('make 50m, 99 mning')).toBe('make 50m, 99 mining')
  })

  it('offers nothing when the line is fine or nothing is near', () => {
    expect(didYouMean('99 woodcutting')).toBe('')
    expect(didYouMean('qzxvbn')).toBe('')
    expect(didYouMean('')).toBe('')
  })
})
