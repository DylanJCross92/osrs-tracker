// How many calls Wise Old Man lets this server make, kept as a rolling count so every caller shares one allowance (docs.wiseoldman.net/api).
// Without an API key: 20 a minute, 500 an hour, 3,000 a day. With a key: 100 a minute, no hourly limit, 20,000 a day. Each limit here sits a little
// under theirs, and a call a person is waiting on (a clan being imported) may use a small reserve the background history imports leave alone.
// Pure: the clock is passed in, so it is tested without waiting.
const MINUTE = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

export const WOM_LIMITS = {
  keyless: { perMinute: 18, perHour: 440, perDay: 2_800 },
  keyed: { perMinute: 90, perHour: Infinity, perDay: 19_000 },
}
const RESERVE = { perMinute: 2, perHour: 50, perDay: 150 }

export function createWomBudget(limits) {
  const calls = []
  return {
    /** Milliseconds until a call is allowed, 0 when it is allowed now. */
    waitMs(now = Date.now(), { priority = false } = {}) {
      while (calls.length && now - calls[0] >= DAY) calls.shift()
      let wait = 0
      for (const [key, span] of [['perMinute', MINUTE], ['perHour', HOUR], ['perDay', DAY]]) {
        const limit = limits[key] + (priority ? RESERVE[key] : 0)
        if (!Number.isFinite(limit)) continue
        const within = calls.filter((t) => now - t < span)
        if (within.length >= limit) wait = Math.max(wait, within[within.length - limit] + span - now)
      }
      return Math.max(wait, 0)
    },
    /** How many calls were made in the last minute, hour and day, with the limits they count against. */
    usage(now = Date.now()) {
      const within = (span) => calls.filter((t) => now - t < span).length
      return { minute: within(MINUTE), hour: within(HOUR), day: within(DAY), limits: { minute: limits.perMinute, hour: Number.isFinite(limits.perHour) ? limits.perHour : null, day: limits.perDay } }
    },
    /** Notes that a call was made. */
    record(now = Date.now()) {
      calls.push(now)
    },
    get used() {
      return calls.length
    },
  }
}
