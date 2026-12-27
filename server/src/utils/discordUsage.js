import { createHash } from 'node:crypto'

// The tally of how the Discord bot is used (services/discordUsage.service.js). Pure helpers: what a command is called in the tally, a server id
// that is safe to store, and the short one-way code that stands in for a Discord user.

/** "gains", or "clan top" for a command with a subcommand. Null when the interaction does not look like a command. */
export function commandLabel(data) {
  const name = String(data?.name || '').toLowerCase()
  if (!/^[a-z0-9_-]{1,32}$/.test(name)) return null
  const sub = data?.options?.find((o) => o?.type === 1 || o?.type === 2)
  const subName = String(sub?.name || '').toLowerCase()
  return /^[a-z0-9_-]{1,32}$/.test(subName) ? `${name} ${subName}` : name
}

/** A command that takes longer than this (in milliseconds) to work out is counted as slow. */
export const SLOW_MS = 5000

/** How one command ended ('ok', 'sorry' for one we could not help with, 'error' for a fault) as the counts to add to the day's tally. */
export function outcomeCounts(outcome, ms) {
  const took = Number.isFinite(ms) && ms > 0 ? Math.min(Math.round(ms), 600_000) : 0
  return {
    sorries: outcome === 'sorry' ? 1 : 0,
    errors: outcome === 'error' ? 1 : 0,
    slow: took > SLOW_MS ? 1 : 0,
    ms: took,
  }
}

/** The server id to keep ('' for a DM, or anything that is not a Discord id). */
export const guildKey = (id) => (/^\d{5,25}$/.test(String(id || '')) ? String(id) : '')

/** A short code for a Discord user: the same person gives the same code, but the id cannot be read back from it. */
export function personCode(userId, salt = '') {
  return createHash('sha256').update(`tickgains-discord:${salt}:${userId}`).digest('hex').slice(0, 12)
}
