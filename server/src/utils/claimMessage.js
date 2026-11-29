// Small pure helpers for claim messages (no database), so they are easy to test.
export const MAX_MESSAGE_LENGTH = 1000

/** The text of a message, trimmed, with control characters removed and its length capped. Empty when there is nothing to send. */
export function cleanMessage(raw) {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_MESSAGE_LENGTH)
}

/** A one-line version for a notice: whitespace collapsed, cut with an ellipsis. */
export function preview(text, max = 90) {
  const one = String(text || '').replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one
}
