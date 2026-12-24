import { pool } from '../db.js'
import { ClanError, loadMembers } from './clans.service.js'
import { enqueueClanEvent } from './clanEvents.service.js'
import { cleanSettings, messagesFor, packWebhook, parseWebhookUrl, testMessage, unpackWebhook } from '../utils/clanDiscord.js'
import { localDay } from '../utils/dates.js'

// A clan's Discord channel: connecting a webhook the leader pasted, and posting what the clan has been up to (see utils/clanDiscord.js for what
// the posts say). Only the webhook's id and token are stored, and every request goes to Discord's own address built from them (DISCORD_API_BASE
// replaces it for tests), so nothing a leader pastes can point the server anywhere else. The token is never logged or sent back to the browser.

const apiBase = () => (process.env.DISCORD_API_BASE || 'https://discord.com/api/v10').replace(/\/$/, '')
const hookUrl = (hook) => `${apiBase()}/webhooks/${hook.id}/${hook.token}`
const TIMEOUT_MS = 8_000
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Milestones wait this long so a burst of 99s becomes one message instead of many.
const COALESCE_MS = 2 * 60_000
// A clan's channel is never flooded: past this many events in a day the rest are dropped.
const MAX_EVENTS_PER_DAY = 100
// After this many failed posts in a row (Discord down, not a deleted webhook) the owner is told on the clan page.
const FAILURES_BEFORE_WARNING = 5
const KEEP_EVENTS_DAYS = 30

// --- connecting ---------------------------------------------------------------------------------------------------------------------

/** Connects the webhook the owner pasted: Discord is asked about it once (which server and channel it belongs to), then a test message is sent. */
export async function connectWebhook(clan, rawUrl) {
  const hook = parseWebhookUrl(rawUrl)
  if (!hook) throw new ClanError('That is not a Discord webhook address. In Discord, open the channel settings, then Integrations, then Webhooks, and copy the webhook URL.')
  let res
  try {
    res = await fetch(hookUrl(hook), { signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new ClanError('Could not reach Discord. Try again in a minute.', 502)
  }
  if (res.status === 401 || res.status === 404) throw new ClanError('Discord does not know that webhook. It may have been deleted: copy a fresh one from the channel settings.')
  if (!res.ok) throw new ClanError('Discord did not accept that webhook. Try again in a minute.', 502)
  const info = await res.json().catch(() => ({}))
  const guild = /^\d{5,25}$/.test(String(info.guild_id || '')) ? String(info.guild_id) : null
  const channel = /^\d{5,25}$/.test(String(info.channel_id || '')) ? String(info.channel_id) : null
  const name = typeof info.name === 'string' ? info.name.replace(/[\u0000-\u001f]/g, '').slice(0, 60) : null
  await pool.query(
    `UPDATE clans SET discord_webhook = $2, discord_webhook_name = $3, discord_guild_id = $4, discord_channel_id = $5, discord_failures = 0, discord_error = NULL WHERE id = $1`,
    [clan.id, packWebhook(hook), name, guild, channel],
  )
  const outcome = await postBody(hook, testMessage(clan))
  if (outcome !== 'ok') throw new ClanError('Discord accepted the webhook but would not take a message from it. Check the channel permissions and try again.', 502)
  return { connected: true, webhookName: name }
}

/** Forgets the webhook (the owner can also delete it in Discord) and what was waiting to be posted. */
export async function disconnectWebhook(clan) {
  await pool.query(
    `UPDATE clans SET discord_webhook = NULL, discord_webhook_name = NULL, discord_guild_id = NULL, discord_channel_id = NULL, discord_failures = 0, discord_error = NULL WHERE id = $1`,
    [clan.id],
  )
  await pool.query('DELETE FROM clan_events WHERE clan_id = $1 AND posted_at IS NULL', [clan.id])
  return { connected: false }
}

/** Changes which kinds of post go out. Returns the settings now in force. */
export async function updateSettings(clan, body) {
  const settings = cleanSettings(body, clan.discord_settings)
  await pool.query('UPDATE clans SET discord_settings = $2::jsonb WHERE id = $1', [clan.id, JSON.stringify(settings)])
  return settings
}

/** Sends the connection test again, for the owner who wants to see it work. */
export async function sendTest(clan) {
  const hook = unpackWebhook(clan.discord_webhook)
  if (!hook) throw new ClanError('This clan is not connected to Discord yet.', 409)
  const outcome = await postBody(hook, testMessage(clan))
  if (outcome === 'gone') {
    await markGone(clan.id)
    throw new ClanError('Discord says that webhook was deleted. Connect a new one.', 409)
  }
  if (outcome !== 'ok') throw new ClanError('Discord would not take the message. Try again in a minute.', 502)
  return { sent: true }
}

// --- posting ------------------------------------------------------------------------------------------------------------------------

/** One message to a webhook: 'ok', 'rate' (slow down, try later), 'gone' (the webhook no longer exists) or 'fail'. */
async function postBody(hook, body) {
  try {
    const res = await fetch(hookUrl(hook), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Nothing a player's name or a clan's title contains can mention anyone.
      body: JSON.stringify({ username: 'TickGains', ...body, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.ok) return 'ok'
    if (res.status === 429) return 'rate'
    if (res.status === 401 || res.status === 404) return 'gone'
    console.error(`[clan-discord] a post was refused: ${res.status}`)
    return 'fail'
  } catch (err) {
    console.error(`[clan-discord] a post could not be sent: ${err.name}`)
    return 'fail'
  }
}

const markGone = (clanId) =>
  pool.query(
    `UPDATE clans SET discord_webhook = NULL, discord_webhook_name = NULL, discord_guild_id = NULL, discord_channel_id = NULL, discord_error = $2 WHERE id = $1`,
    [clanId, 'Discord says the webhook was deleted, so nothing is being posted. Connect a new one to start again.'],
  )

async function flushClan(clan) {
  const hook = unpackWebhook(clan.discord_webhook)
  if (!hook) return
  const { rows: waiting } = await pool.query(`SELECT id, kind, payload, created_at FROM clan_events WHERE clan_id = $1 AND posted_at IS NULL ORDER BY id LIMIT 100`, [clan.id])
  const { rows: sent } = await pool.query(`SELECT count(*)::int AS n FROM clan_events WHERE clan_id = $1 AND posted_at > now() - interval '1 day'`, [clan.id])
  if (sent[0].n >= MAX_EVENTS_PER_DAY) {
    await pool.query('UPDATE clan_events SET posted_at = now() WHERE id = ANY($1::int[])', [waiting.map((e) => e.id)])
    return
  }
  // Milestones go out together once the oldest has waited a couple of minutes; everything else goes now.
  const oldestMilestone = waiting.find((e) => e.kind === 'milestone')
  const holdMilestones = oldestMilestone && Date.now() - new Date(oldestMilestone.created_at).getTime() < COALESCE_MS
  const ready = waiting.filter((e) => !(holdMilestones && e.kind === 'milestone'))
  for (const msg of messagesFor({ slug: clan.slug, name: clan.name }, ready)) {
    if (msg.body) {
      const outcome = await postBody(hook, msg.body)
      if (outcome === 'rate') return // Discord asked us to slow down: the rest waits for the next pass
      if (outcome === 'gone') {
        await markGone(clan.id)
        return
      }
      if (outcome === 'fail') {
        const { rows } = await pool.query('UPDATE clans SET discord_failures = discord_failures + 1 WHERE id = $1 RETURNING discord_failures', [clan.id])
        if (rows[0]?.discord_failures >= FAILURES_BEFORE_WARNING) {
          await pool.query('UPDATE clans SET discord_error = $2 WHERE id = $1', [clan.id, 'Discord has not accepted the last few posts. If this keeps up, connect the webhook again.'])
        }
        return
      }
      await sleep(1_000) // webhooks allow a handful of posts every couple of seconds
    }
    await pool.query('UPDATE clan_events SET posted_at = now() WHERE id = ANY($1::int[])', [msg.ids])
    await pool.query('UPDATE clans SET discord_failures = 0, discord_error = NULL WHERE id = $1 AND (discord_failures > 0 OR discord_error IS NOT NULL)', [clan.id])
  }
}

/** One pass of the job: posts what is waiting for every connected clan, and clears old rows. */
export async function flushClanEvents() {
  const { rows } = await pool.query(
    `SELECT c.id, c.slug, c.name, c.discord_webhook FROM clans c
     WHERE c.discord_webhook IS NOT NULL AND EXISTS (SELECT 1 FROM clan_events e WHERE e.clan_id = c.id AND e.posted_at IS NULL) ORDER BY c.id LIMIT 50`,
  )
  for (const clan of rows) {
    try {
      await flushClan(clan)
    } catch (err) {
      console.error(`[clan-discord] clan ${clan.id} failed:`, err.message)
    }
  }
  await pool.query(`DELETE FROM clan_events WHERE posted_at < now() - ($1 * interval '1 day')`, [KEEP_EVENTS_DAYS]).catch(() => {})
  return rows.length
}

// --- the weekly recap -----------------------------------------------------------------------------------------------------------------

/** Queues the week's recap for every connected clan that has it on. Written once a week per clan (the key is the week's Monday). */
export async function queueWeeklyRecaps(now = new Date()) {
  const week = localDay(now)
  const { rows } = await pool.query(
    `SELECT * FROM clans WHERE discord_webhook IS NOT NULL AND COALESCE((discord_settings ->> 'weekly')::boolean, true)`,
  )
  let queued = 0
  for (const clan of rows) {
    try {
      const members = await loadMembers(clan)
      const gains = members.filter((m) => m.weekGain > 0)
      const payload = {
        top: gains.slice(0, 5).map((m) => ({ displayName: m.displayName, gain: m.weekGain })),
        total: gains.reduce((sum, m) => sum + m.weekGain, 0),
        active: gains.length,
        members: members.length,
      }
      if (await enqueueClanEvent(clan.id, 'weekly', payload, `weekly:${week}`)) queued++
    } catch (err) {
      console.error(`[clan-discord] weekly recap failed for clan ${clan.id}:`, err.message)
    }
  }
  return queued
}
