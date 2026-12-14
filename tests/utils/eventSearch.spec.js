import { describe, expect, it } from 'vitest'
import { searchWords, stepMatches } from '@/utils/eventSearch'

const page = { name: 'spa_page_view', props: { page_path: '/calculators/attack' } }
const share = { name: 'plan_share', props: { method: 'copy_link' } }

describe('searching a visitor step', () => {
  it('matches the words as the step reads, in any order and case', () => {
    expect(stepMatches(page, searchWords('Viewed calculators'))).toBe(true)
    expect(stepMatches(page, searchWords('page /calculators/attack'))).toBe(true)
    expect(stepMatches(share, searchWords('COPY plan share'))).toBe(true)
    expect(stepMatches(share, searchWords('method: copy_link'))).toBe(true)
  })

  it('needs every word in the one step, and nothing matches an empty search', () => {
    expect(stepMatches(share, searchWords('share calculators'))).toBe(false)
    expect(stepMatches(page, searchWords('   '))).toBe(false)
  })
})
