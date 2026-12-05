// Who an announcement email goes to. Pure (no database): it merges the two lists and drops repeats, so the rules are easy to test.
//   users        accounts with a confirmed email that have not unsubscribed and are not on the team: [{ id, email }]
//   subscribers  people who asked to hear about news and have not unsubscribed: [{ email, unsub_token }]
//   excluded     addresses to leave out whichever list they are on: anyone who unsubscribed either way, and the team
//   alreadySent  addresses this announcement already went to
// One entry per address (an account wins over a subscriber with the same address), nobody already sent to, in a steady order.
// Returns [{ email, kind: 'user' | 'subscriber', userId?, token? }].
export function buildAudience({ users = [], subscribers = [], excluded = [], alreadySent = [] } = {}) {
  const lower = (e) => String(e || '').trim().toLowerCase()
  const skip = new Set([...excluded, ...alreadySent].map(lower))
  const seen = new Set()
  const out = []
  const add = (entry) => {
    const key = lower(entry.email)
    if (!key.includes('@') || seen.has(key) || skip.has(key)) return
    seen.add(key)
    out.push({ ...entry, email: String(entry.email).trim() })
  }
  for (const u of users) add({ email: u.email, kind: 'user', userId: u.id })
  for (const s of subscribers) add({ email: s.email, kind: 'subscriber', token: s.unsub_token })
  return out
}
