// What the Users tab works out from the account list. Pure functions, so they are easy to test.

/**
 * How active an account was over a range of `days`, from how many different days it did anything, measured against the days it could have been
 * active: the range, or since it signed up when that is shorter (an account made 4 days ago that came back on 4 days is not "light", it only had 4).
 * 'team' (admins are not counted), 'high' (on about 2 days in 5 or more, and at least 5 days), 'regular' (on about 1 day in 7 or more, and at least 2
 * days), 'light' (anything less) or 'quiet' (nothing recorded). { level, label, share } where share is 0 to 1 for a small meter.
 */
export function activityLevel(account, days, now = new Date()) {
  if (account.team) return { level: 'team', label: 'Team', share: 0 }
  const active = Math.max(0, Number(account.activeDays) || 0)
  const made = account.createdAt ? new Date(account.createdAt).getTime() : NaN
  const age = Number.isFinite(made) ? Math.max(1, Math.ceil((now.getTime() - made) / 86_400_000)) : days
  const window = Math.max(1, Math.min(days || age, age))
  const share = Math.min(1, active / window)
  if (!active) return { level: 'quiet', label: 'Quiet', share: 0 }
  if (share >= 0.4 && active >= 5) return { level: 'high', label: 'Very active', share }
  if (share >= 0.15 && active >= 2) return { level: 'regular', label: 'Regular', share }
  return { level: 'light', label: 'Light', share }
}

/** The headline numbers: how many accounts, how many confirmed their email, how many claimed a player, how many were active. */
export function usersSummary(accounts, days) {
  const list = accounts || []
  const verified = list.filter((a) => a.verifiedAt).length
  const claimed = list.filter((a) => a.players.length).length
  const active = list.filter((a) => !a.team && a.activeDays > 0).length
  const people = list.filter((a) => !a.team).length
  const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '-')
  return {
    total: list.length,
    verified,
    verifiedPct: pct(verified, list.length),
    claimed,
    claimedPct: pct(claimed, list.length),
    waiting: list.filter((a) => !a.players.length && a.pending > 0).length,
    active,
    activePct: pct(active, people),
    days,
  }
}

export const FILTERS = [
  { key: 'all', label: 'Everyone' },
  { key: 'unverified', label: 'Email not confirmed' },
  { key: 'noclaim', label: 'No player claimed' },
  { key: 'claimed', label: 'Claimed a player' },
  { key: 'active', label: 'Active' },
  { key: 'quiet', label: 'Quiet' },
]

export const SORTS = [
  { key: 'seen', label: 'Last seen' },
  { key: 'joined', label: 'Signed up' },
  { key: 'active', label: 'Most active' },
]

const time = (iso) => (iso ? new Date(iso).getTime() : 0)

/** The accounts matching the search text and the filter, in the chosen order. */
export function filterUsers(accounts, { query = '', filter = 'all', sort = 'seen' } = {}) {
  const q = String(query).trim().toLowerCase()
  const keep = {
    all: () => true,
    unverified: (a) => !a.verifiedAt,
    noclaim: (a) => !a.players.length,
    claimed: (a) => a.players.length > 0,
    active: (a) => !a.team && a.activeDays > 0,
    quiet: (a) => !a.team && !a.activeDays,
  }[filter] || (() => true)
  const out = (accounts || []).filter((a) => keep(a) && (!q || a.email.toLowerCase().includes(q) || a.players.some((p) => p.toLowerCase().includes(q))))
  const by = {
    seen: (a, b) => time(b.lastSeen) - time(a.lastSeen),
    joined: (a, b) => time(b.createdAt) - time(a.createdAt),
    active: (a, b) => b.activeDays - a.activeDays || b.steps - a.steps || time(b.lastSeen) - time(a.lastSeen),
  }[sort] || (() => 0)
  return out.sort(by)
}

/** The claim email can go to an account once a day: how many milliseconds are left before it can be sent again (0 when it can). */
export const CLAIM_EMAIL_COOLDOWN_MS = 24 * 3_600_000
export function claimEmailWait(account, now = Date.now()) {
  if (!account?.nudgedAt) return 0
  return Math.max(0, new Date(account.nudgedAt).getTime() + CLAIM_EMAIL_COOLDOWN_MS - now)
}

/**
 * The bars of an account's activity strip, from its steps per day (oldest first, ending today): at most `max` bars, so a long range groups days
 * together. Each bar is { n, h, ago, span }: the steps in it, a height from 0 to 1 (a log scale so a heavy day does not flatten the quiet ones, and any
 * day with something in it shows), how many days ago it ends, and how many days it covers.
 */
export function activityStrip(daily, max = 30) {
  const list = (daily || []).map((n) => Math.max(0, Number(n) || 0))
  if (!list.length) return []
  const size = Math.max(1, Math.ceil(list.length / max))
  const bars = []
  for (let end = list.length; end > 0; end -= size) {
    const from = Math.max(0, end - size)
    const n = list.slice(from, end).reduce((a, b) => a + b, 0)
    bars.unshift({ n, ago: list.length - end, span: end - from })
  }
  // Heights scale with the busiest bar of the account (log), at least a quarter of the height for any bar with activity.
  const top = Math.log1p(Math.max(...bars.map((b) => b.n), 1))
  return bars.map((b) => ({ ...b, h: b.n ? Math.max(0.25, Math.log1p(b.n) / top) : 0 }))
}
