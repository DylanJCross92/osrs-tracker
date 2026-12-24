import { pool } from '../db.js'
import { addDays } from '../utils/dates.js'
import { commandLabel, guildKey, personCode } from '../utils/discordUsage.js'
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
    }
  } catch {
    // Counting must never get in the way of an answer.
  }
}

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
    pool.query(`SELECT command, sum(uses)::int AS uses FROM discord_usage WHERE day > ${SQL_STATS_TODAY} - $1::int GROUP BY command ORDER BY uses DESC, command`, [days]),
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
    commands: commands.rows.map((r) => ({ command: r.command, uses: r.uses })),
    serverList: servers.rows.map((r) => ({ guildId: r.guild_id, uses: r.uses, people: peopleBy.get(r.guild_id) || 0, lastDay: r.last_day, topCommand: r.top_command, clan: clanBy.get(r.guild_id) || null })),
  }
}
