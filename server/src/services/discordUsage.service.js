import { pool } from '../db.js'
import { addDays } from '../utils/dates.js'
import { commandLabel, guildKey, outcomeCounts, personCode } from '../utils/discordUsage.js'
import { SQL_STATS_TODAY, statsDay } from '../utils/statsDay.js'

const KEEP_DAYS = 400

/** Count one use of a command: which command, in which server (none in a DM), and a one-way code for who. Never throws. */
export async function recordDiscordUse(data, userId, guildId) {
  try {
    const command = commandLabel(data)
    if (!command) return
    const guild = guildKey(guildId)
    const day = statsDay()
    await pool.query(
      `INSERT INTO discord_usage (day, command, guild_id, uses) VALUES ($1, $2, $3, 1)
       ON CONFLICT (day, command, guild_id) DO UPDATE SET uses = discord_usage.uses + 1`,
      [day, command, guild],
    )
    await pool.query(`INSERT INTO discord_usage_people (day, guild_id, person) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [day, guild, personCode(userId, process.env.DISCORD_APP_PUBLIC_KEY || '')])
    // Old days are dropped now and then, so the tally does not grow for ever.
    if (Math.random() < 0.01) {
      await pool.query(`DELETE FROM discord_usage WHERE day < ${SQL_STATS_TODAY} - $1::int`, [KEEP_DAYS])
      await pool.query(`DELETE FROM discord_usage_people WHERE day < ${SQL_STATS_TODAY} - $1::int`, [KEEP_DAYS])
      await pool.query(`DELETE FROM discord_player_lookups WHERE day < ${SQL_STATS_TODAY} - $1::int`, [KEEP_DAYS])
    }
  } catch {
    // Counting must never get in the way of an answer.
  }
}

/**
 * Count how a command ended: answered, could not help (an unknown player and the like) or went wrong, and how long it took. `day` is the day the command
 * started on, so the outcome lands with its use. Never throws.
 */
export async function recordDiscordOutcome(data, guildId, outcome, ms, day = statsDay()) {
  try {
    const command = commandLabel(data)
    if (!command) return
    const c = outcomeCounts(outcome, ms)
    await pool.query(
      `INSERT INTO discord_usage (day, command, guild_id, uses, timed, sorries, errors, slow, ms_total) VALUES ($1, $2, $3, 0, 1, $4, $5, $6, $7)
       ON CONFLICT (day, command, guild_id) DO UPDATE SET timed = discord_usage.timed + 1, sorries = discord_usage.sorries + EXCLUDED.sorries,
         errors = discord_usage.errors + EXCLUDED.errors, slow = discord_usage.slow + EXCLUDED.slow, ms_total = discord_usage.ms_total + EXCLUDED.ms_total`,
      [day, command, guildKey(guildId), c.sorries, c.errors, c.slow, c.ms],
    )
  } catch {
    // Counting must never get in the way of an answer.
  }
}

/** Count one question about a player (by their id), in today's tally. Nothing about who asked is kept. Never throws. */
export async function recordPlayerLookup(playerId) {
  try {
    if (!Number.isInteger(playerId) || playerId <= 0) return
    await pool.query(
      `INSERT INTO discord_player_lookups (day, player_id, uses) VALUES ($1, $2, 1) ON CONFLICT (day, player_id) DO UPDATE SET uses = discord_player_lookups.uses + 1`,
      [statsDay(), playerId],
    )
  } catch {
    // Counting must never get in the way of an answer.
  }
}

// The whole range's problems from each command's counts: how many were answered at all (timed), could not be helped, went wrong or were slow.
function problemTotals(rows) {
  const sum = (key) => rows.reduce((n, r) => n + (Number(r[key]) || 0), 0)
  const timed = sum('timed')
  return { timed, sorries: sum('sorries'), errors: sum('errors'), slow: sum('slow'), avgMs: timed ? Math.round(sum('ms_total') / timed) : null }
}

// Players claimed by an owner or admin account: the owner's own use of the bot is not part of who uses it, so these stay out of the player lists and counts.
const NOT_STAFF_PLAYER = (col) => `${col} NOT IN (SELECT pc.player_id FROM profile_claims pc JOIN users su ON su.id = pc.user_id WHERE pc.status = 'verified' AND su.roles && ARRAY['owner','admin']::text[])`

/** The owner's view of the last `days` days: totals, uses a day, the commands, and each server (by id, with the clan connected from it if any). */
export async function discordUsage(days) {
  const [totals, daily, commands, servers, clans, people] = await Promise.all([
    pool.query(
      `SELECT COALESCE(sum(uses), 0)::int AS uses,
              COALESCE(sum(uses) FILTER (WHERE guild_id = ''), 0)::int AS dm_uses,
              count(DISTINCT guild_id) FILTER (WHERE guild_id <> '')::int AS servers
       FROM discord_usage WHERE day > ${SQL_STATS_TODAY} - $1::int`,
      [days],
    ),
    pool.query(`SELECT day::text AS day, sum(uses)::int AS uses FROM discord_usage WHERE day > ${SQL_STATS_TODAY} - $1::int GROUP BY day ORDER BY day`, [days]),
    pool.query(
      `SELECT command, sum(uses)::int AS uses, COALESCE(sum(timed), 0)::int AS timed, COALESCE(sum(sorries), 0)::int AS sorries, COALESCE(sum(errors), 0)::int AS errors,
              COALESCE(sum(slow), 0)::int AS slow, COALESCE(sum(ms_total), 0)::bigint AS ms_total
       FROM discord_usage WHERE day > ${SQL_STATS_TODAY} - $1::int GROUP BY command ORDER BY uses DESC, command`,
      [days],
    ),
    pool.query(
      `SELECT guild_id, sum(uses)::int AS uses, max(day)::text AS last_day,
              (array_agg(command ORDER BY uses DESC))[1] AS top_command
       FROM discord_usage WHERE day > ${SQL_STATS_TODAY} - $1::int AND guild_id <> ''
       GROUP BY guild_id ORDER BY uses DESC, guild_id LIMIT 100`,
      [days],
    ),
    pool.query(`SELECT discord_guild_id AS guild_id, name, slug FROM clans WHERE discord_guild_id IS NOT NULL`),
    pool.query(
      `SELECT count(DISTINCT person)::int AS everyone,
              count(DISTINCT person) FILTER (WHERE guild_id = '')::int AS dm
       FROM discord_usage_people WHERE day > ${SQL_STATS_TODAY} - $1::int`,
      [days],
    ),
  ])
  const perServer = await pool.query(
    `SELECT guild_id, count(DISTINCT person)::int AS people FROM discord_usage_people WHERE day > ${SQL_STATS_TODAY} - $1::int AND guild_id <> '' GROUP BY guild_id`,
    [days],
  )
  const [lookups, linkTotals, linkList] = await Promise.all([
    pool.query(
      `SELECT p.username, p.display_name, sum(l.uses)::int AS uses, count(DISTINCT l.day)::int AS days
       FROM discord_player_lookups l JOIN players p ON p.id = l.player_id
       WHERE l.day > ${SQL_STATS_TODAY} - $1::int AND ${NOT_STAFF_PLAYER('p.id')} GROUP BY p.id ORDER BY uses DESC, p.username LIMIT 15`,
      [days],
    ),
    // Players someone linked with /me set (not limited to the range): how many, how many are new in it, and how many have a TickGains account.
    pool.query(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE l.created_at > now() - ($1::int * interval '1 day'))::int AS recent,
              count(*) FILTER (WHERE c.player_id IS NOT NULL)::int AS claimed
       FROM discord_links l LEFT JOIN (SELECT DISTINCT player_id FROM profile_claims WHERE status = 'verified') c ON c.player_id = l.player_id
       WHERE ${NOT_STAFF_PLAYER('l.player_id')}`,
      [days],
    ),
    // Only the player and the day: never the Discord user.
    pool.query(
      `SELECT p.username, p.display_name, l.created_at, (c.player_id IS NOT NULL) AS claimed
       FROM discord_links l JOIN players p ON p.id = l.player_id
       LEFT JOIN (SELECT DISTINCT player_id FROM profile_claims WHERE status = 'verified') c ON c.player_id = l.player_id
       WHERE ${NOT_STAFF_PLAYER('l.player_id')}
       ORDER BY l.created_at DESC, p.username LIMIT 100`,
    ),
  ])
  const peopleBy = new Map(perServer.rows.map((r) => [r.guild_id, r.people]))
  const clanBy = new Map(clans.rows.map((c) => [c.guild_id, { name: c.name, slug: c.slug }]))
  const today = statsDay()
  const byDay = new Map(daily.rows.map((r) => [r.day, r.uses]))
  const span = Math.min(days, 30)
  const series = Array.from({ length: span }, (_, i) => {
    const day = addDays(today, i - (span - 1))
    return { day, uses: byDay.get(day) || 0 }
  })
  const t = totals.rows[0]
  return {
    days,
    uses: t.uses,
    dmUses: t.dm_uses,
    servers: t.servers,
    people: people.rows[0].everyone,
    dmPeople: people.rows[0].dm,
    daily: series,
    commands: commands.rows.map((r) => ({ command: r.command, uses: r.uses, timed: r.timed, sorries: r.sorries, errors: r.errors, slow: r.slow, avgMs: r.timed ? Math.round(Number(r.ms_total) / r.timed) : null })),
    problems: problemTotals(commands.rows),
    topPlayers: lookups.rows.map((r) => ({ username: r.username, displayName: r.display_name, uses: r.uses, days: r.days })),
    linked: {
      total: linkTotals.rows[0].total,
      recent: linkTotals.rows[0].recent,
      claimed: linkTotals.rows[0].claimed,
      list: linkList.rows.map((r) => ({ username: r.username, displayName: r.display_name, linkedAt: r.created_at, claimed: Boolean(r.claimed) })),
    },
    serverList: servers.rows.map((r) => ({ guildId: r.guild_id, uses: r.uses, people: peopleBy.get(r.guild_id) || 0, lastDay: r.last_day, topCommand: r.top_command, clan: clanBy.get(r.guild_id) || null })),
  }
}
