import { describe, expect, it } from 'vitest'
import { MAX_MESSAGE_LENGTH, cleanMessage, preview } from '../../server/src/utils/claimMessage.js'

describe('cleanMessage', () => {
  it('trims and keeps normal text', () => {
    expect(cleanMessage('  Can you be online at 9 AM?  ')).toBe('Can you be online at 9 AM?')
  })
  it('returns empty for blanks and non-strings', () => {
    expect(cleanMessage('   \n ')).toBe('')
    expect(cleanMessage(null)).toBe('')
    expect(cleanMessage({ body: 'x' })).toBe('')
  })
  it('keeps line breaks but collapses long runs and normalises Windows endings', () => {
    expect(cleanMessage('a\r\nb\n\n\n\n\nc')).toBe('a\nb\n\nc')
  })
  it('strips control characters', () => {
    expect(cleanMessage('he\u0000llo\u0007')).toBe('hello')
  })
  it('caps the length', () => {
    expect(cleanMessage('x'.repeat(MAX_MESSAGE_LENGTH + 500))).toHaveLength(MAX_MESSAGE_LENGTH)
  })
})

describe('preview', () => {
  it('collapses whitespace into one line', () => {
    expect(preview('a\n\n b   c')).toBe('a b c')
  })
  it('cuts long text with an ellipsis', () => {
    const out = preview('word '.repeat(60), 30)
    expect(out.length).toBeLessThanOrEqual(30)
    expect(out.endsWith('…')).toBe(true)
  })
  it('leaves short text alone', () => {
    expect(preview('hello', 90)).toBe('hello')
  })
})
