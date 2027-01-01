import { pool } from '../db.js'
import { BASELINE_CUTOFF_SQL, listPlayers } from './players.service.js'
import { achievementDefinitions, notifyCheer, recordCheer } from './milestones.service.js'
import { buildInsights } from './discoverInsights.service.js'
import { recordTopGainer, getTopGainerStats } from './topGainers.service.js'
import { combatLevelFromSkills } from '../utils/combat.js'
import { pickTopGainer } from '../utils/topGainers.js'
import { activityEvents, olderByKind } from '../utils/activityEvents.js'
import { withTrackedCounts } from '../utils/discoverParts.js'
import { MAX_TOTAL_LEVEL } from './milestones.service.js'
import { COUNTED_PLAYER } from './stats.service.js'
import { keptCopy } from '../utils/keptCopy.js'
import { staleCache } from '../utils/staleCache.js'
import { APP_TIMEZONE, localDay } from '../utils/dates.js'

// Today's top three can be congratulated. The cheer is kept like a milestone's, with the game day (as 20261210) for its value.
export const CHAMPION_CHEER = 'day_gain'
const CHAMPIONS = 3
// How far back "See more 99s" goes.
export const NINE_FEED = 96
const gameDayNumber = () => Number(localDay(Date.now()).replace(/-/g, ''))
export const championsToday = (players) =>
  players
    .filter((p) => p.gains?.day?.xp > 0)
    .sort((a, b) => b.gains.day.xp - a.gains.day.xp)
    .slice(0, CHAMPIONS)

/** Congratulates one of today's top three. Returns how many have, or null when that player is not one of them. */
export async function cheerChampion(playerId, visitor, cheerer = null) {
  const { players } = await getDiscover()
  if (!championsToday(players).some((p) => p.id === playerId)) return null
  const what = { type: CHAMPION_CHEER, skill: '', value: gameDayNumber() }
  const { isNew, count } = await recordCheer(playerId, what, visitor)
  if (isNew) notifyCheer(playerId, what, [visitor].flat()[0], cheerer, "being one of today's biggest XP gainers")
  return count
}

function card(p, featured = null) {
  const skills = p.latest?.skills || {}
  const entries = Object.entries(skills)
  const highest = entries.sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp)[0]
  return {
    id: p.id,
    username: p.username,
    displayName: p.displayName,
    mode: p.mode || 'main',
    badge: p.badge,
    claimed: p.claimed,
    overallLevel: p.latest?.overallLevel ?? null,
    overallXp: p.latest?.overallXp ?? null,
    overallRank: p.latest?.overallRank ?? null,
    featured: featured || (highest ? { kind: 'skill', skill: highest[0], text: `Level ${highest[1].level} ${highest[0]}` } : null),
  }
}

const gainText = (g) => (g ? { kind: 'gain', skill: g.topSkill, xp: g.xp, text: `+${Math.round(g.xp).toLocaleString('en-US')} XP` } : null)

// Compact per-player record the client uses for interactive leaderboards.
function compact(p) {
  const l = p.latest
  const highest = Object.entries(l?.skills || {}).sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp)[0]
  return {
    id: p.id,
    username: p.username,
    displayName: p.displayName,
    mode: p.mode || 'main',
    badge: p.badge,
    claimed: p.claimed,
    accountType: p.accountType,
    build: p.build,
    freeToPlay: p.freeToPlay,
    overallLevel: l?.overallLevel ?? null,
    combatLevel: combatLevelFromSkills(l?.skills),
    overallXp: l?.overallXp ?? null,
    overallRank: l?.overallRank ?? null,
    capturedAt: l?.capturedAt ?? null,
    highest: highest ? { skill: highest[0], level: highest[1].level } : null,
    gains: {
      h24: p.gains?.h24 ? { xp: p.gains.h24.xp, topSkill: p.gains.h24.topSkill, topSkillXp: p.gains.h24.topSkillXp, topSkills: p.gains.h24.topSkills } : null,
      day: p.gains?.day ? { xp: p.gains.day.xp, topSkill: p.gains.day.topSkill, topSkillXp: p.gains.day.topSkillXp, topSkills: p.gains.day.topSkills } : null,
      week: p.gains?.week ? { xp: p.gains.week.xp, topSkill: p.gains.week.topSkill, topSkillXp: p.gains.week.topSkillXp, topSkills: p.gains.week.topSkills } : null,
      month: p.gains?.month ? { xp: p.gains.month.xp, topSkill: p.gains.month.topSkill, topSkillXp: p.gains.month.topSkillXp, topSkills: p.gains.month.topSkills } : null,
    },
    skillGains: p.skillGains,
    skillLevels: Object.fromEntries(Object.entries(l?.skills || {}).map(([k, v]) => [k, { level: v.level, xp: v.xp }])),
  }
}

const ACTIVITY_WINDOW_DAYS = 7
// How many of the newest events the live feed shows, and how many of one kind its filters can show.
const FEED_NEWEST = 60
const FEED_OF_EACH_KIND = 40
// How far back before the window a player's last snapshot is looked for (the longest gap that still counts).
const LOOKBACK_DAYS = 14

/**
 * Newest-first feed of what just happened across all players: level-ups and
 * 99s (from consecutive snapshots), big XP gains, and XP / total-level
 * milestones. A snapshot is only saved when something changed, so snapshots can be
 * days apart for someone who trains now and then; see utils/activityEvents.js for how
 * long a gap still counts. Returns { activity: the newest, olderActivity: older ones for the filters (see olderByKind) }.
 */
async function getActivity(byId) {
  // Each player's newest snapshot from before the window comes first, as what the first newer one is compared with (a player who trains rarely
  // or updates by hand can have days between snapshots).
  const snaps = await pool.query(
    `SELECT player_id, captured_at, overall_xp, overall_level, skills, gap_from FROM (
       SELECT DISTINCT ON (player_id) player_id, captured_at, overall_xp, overall_level, skills, gap_from
       FROM snapshots
       WHERE captured_at < now() - ($1::int * interval '1 day') AND captured_at >= now() - ($2::int * interval '1 day')
       ORDER BY player_id, captured_at DESC
     ) base
     UNION ALL
     SELECT player_id, captured_at, overall_xp, overall_level, skills, gap_from
     FROM snapshots
     WHERE captured_at >= now() - ($1::int * interval '1 day')
     ORDER BY player_id ASC, captured_at ASC`,
    [ACTIVITY_WINDOW_DAYS, ACTIVITY_WINDOW_DAYS + LOOKBACK_DAYS],
  )
  const events = activityEvents(snaps.rows, byId, Date.now() - ACTIVITY_WINDOW_DAYS * 86_400_000)

  const ms = await pool.query(
    `SELECT player_id, milestone_type, skill, value, occurred_at
     FROM player_milestones
     WHERE occurred_at >= now() - ($1::int * interval '1 day') AND milestone_type IN ('skill_xp','total_level','total_xp')`,
    [ACTIVITY_WINDOW_DAYS],
  )
  const titles = new Map(achievementDefinitions().map((d) => [`${d.type}|${d.skill}|${d.value}`, d.title]))
  for (const r of ms.rows) {
    if (!byId.has(r.player_id)) continue
    events.push({
      id: `ms:${r.player_id}:${r.milestone_type}:${r.skill}:${r.value}`,
      kind: 'milestone',
      playerId: r.player_id,
      skill: r.skill || null,
      title: titles.get(`${r.milestone_type}|${r.skill}|${Number(r.value)}`) || 'Milestone',
      at: r.occurred_at,
      ...(r.milestone_type === 'skill_xp' && Number(r.value) === 200_000_000 ? { cheer: { type: 'skill_xp', value: 200_000_000 } } : {}),
    })
  }

  events.sort((a, b) => new Date(b.at) - new Date(a.at))
  const named = (e) => {
    const p = byId.get(e.playerId)
    return { ...e, username: p.username, displayName: p.displayName, badge: p.badge, claimed: p.claimed }
  }
  const activity = events.slice(0, FEED_NEWEST).map(named)
  const olderActivity = olderByKind(events, FEED_NEWEST, FEED_OF_EACH_KIND).map(named)
  const feed = [...activity, ...olderActivity]

  // Congratulation counts for the 99s and 200M milestones in the feed (visitors can congratulate right from it).
  const cheerable = feed.filter((e) => e.cheer)
  if (cheerable.length) {
    const counts = await pool.query(
      `SELECT player_id, milestone_type, skill, value, COUNT(*)::int AS n FROM milestone_cheers
       WHERE player_id = ANY($1) GROUP BY player_id, milestone_type, skill, value`,
      [[...new Set(cheerable.map((e) => e.playerId))]],
    )
    const byKey = new Map(counts.rows.map((r) => [`${r.player_id}|${r.milestone_type}|${r.skill}|${Number(r.value)}`, r.n]))
    for (const e of cheerable) e.cheer.count = byKey.get(`${e.playerId}|${e.cheer.type}|${e.skill || ''}|${e.cheer.value}`) || 0
  }
  return { activity, olderActivity }
}

// Kept copies (utils/keptCopy.js): live pieces for 45s (the page asks every 30 seconds), the heavier insights (history comparisons, spotlight)
// for 10 minutes. After new data (a refresh, a scheduled sync) the next request starts a rebuild but is still answered at once from the copy
// there is, so new activity shows up a poll later instead of someone waiting for every player to be read again.
const logFailure = (what) => (err) => console.error(`[discover] could not rebuild ${what}: ${err.message}`)
const liveCopy = keptCopy({ ttl: 45_000, minGap: 15_000, onError: logFailure('the live lists') })
const hardcoreCopy = keptCopy({ ttl: 45_000, minGap: 15_000, onError: logFailure('the Hardcore Worlds board') })
const insightsCopy = keptCopy({ ttl: 10 * 60_000, maxStale: 60 * 60_000, onError: logFailure('the insights') })

/** Says the data has changed. `insights: false` keeps the heavy history insights, which do not need to follow every single new snapshot. */
export function invalidateDiscoverCache({ insights = true } = {}) {
  liveCopy.expire()
  hardcoreCopy.expire()
  if (insights) insightsCopy.expire()
}

export function getDiscover({ wait = false } = {}) {
  return liveCopy.get(buildDiscover, { wait })
}

/** How many players are tracked, and how many were added since 6 AM. One quick count, unlike the lists, which take seconds to build. */
async function queryTrackedCounts() {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n, (count(*) FILTER (WHERE p.created_at >= ${BASELINE_CUTOFF_SQL.day}))::int AS today FROM players p WHERE ${COUNTED_PLAYER}`,
    [APP_TIMEZONE],
  )
  return rows[0]
}
const trackedCounts = staleCache({ build: queryTrackedCounts, ttl: 10_000, maxStale: 120_000 })

/**
 * Discover as the pages get it: the kept copy (which can be several minutes behind while the next one is built) with the player count and today's new
 * players brought up to date, because those are one quick count and are the numbers people compare with what the admin list shows.
 */
export async function getDiscoverCurrent(options) {
  const [full, counts] = await Promise.all([getDiscover(options), trackedCounts().catch(() => null)])
  return counts ? withTrackedCounts(full, counts) : full
}

/**
 * The leaderboard for Hardcore Worlds characters (the same player shape as the main one, so the page can rank it the same ways), plus what only
 * they have: when the current life began and how many times the character has started again. Tracked characters only.
 */
export function getHardcoreBoard() {
  return hardcoreCopy.get(buildHardcoreBoard)
}

async function buildHardcoreBoard() {
  const all = (await listPlayers({ skillGains: true, mode: 'hardcore' })).filter((p) => p.latest)
  const { rows } = await pool.query(
    `SELECT player_id,
            COUNT(*) FILTER (WHERE kind = 'reset')::int AS resets,
            MAX(occurred_at) FILTER (WHERE kind IN ('reset', 'joined')) AS life_started_at
     FROM hardcore_events WHERE player_id = ANY($1::int[]) GROUP BY player_id`,
    [all.map((p) => p.id)],
  )
  const byId = new Map(rows.map((r) => [r.player_id, r]))
  return {
    generatedAt: new Date().toISOString(),
    players: all.map((p) => ({
      ...compact(p),
      resets: byId.get(p.id)?.resets ?? 0,
      lifeStartedAt: byId.get(p.id)?.life_started_at ?? p.createdAt,
      status: p.hardcoreStatus || 'active',
      life: p.latest.life ?? 1,
    })),
  }
}

/** Public discovery data: interactive leaderboards + a live activity feed + curated lists + insights. */
async function buildDiscover() {
  const all = await listPlayers({ skillGains: true })
  const players = all.filter((p) => p.latest)
  const byId = new Map(players.map((p) => [p.id, p]))

  const recentlyTracked = [...players].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8).map((p) => ({ ...card(p), trackedAt: p.createdAt }))

  const gainsBy = (period) =>
    players
      .filter((p) => p.gains?.[period]?.xp > 0)
      .sort((a, b) => b.gains[period].xp - a.gains[period].xp)
      .slice(0, 8)
      .map((p) => card(p, gainText(p.gains[period])))

  const approachingMax = players
    .filter((p) => p.latest.overallLevel < MAX_TOTAL_LEVEL)
    .sort((a, b) => b.latest.overallLevel - a.latest.overallLevel)
    .slice(0, 8)
    .map((p) => {
      const left = Object.values(p.latest.skills).filter((s) => s.level < 99).length
      return card(p, { kind: 'progress', text: `${left} skill${left === 1 ? '' : 's'} from 99` })
    })

  const recent99Rows = await pool.query(
    `SELECT DISTINCT ON (player_id) player_id, skill, occurred_at
     FROM player_milestones
     WHERE milestone_type = 'skill_level' AND value = 99 AND occurred_at IS NOT NULL
     ORDER BY player_id, occurred_at DESC`,
  )
  const nineCard = (r) => {
    const p = byId.get(r.player_id)
    // How many 99s they have: with only the one, the cape is untrimmed.
    const nines = Object.entries(p.latest.skills).filter(([name, s]) => name !== 'Overall' && s.level >= 99).length
    return card(p, { kind: 'milestone', skill: r.skill, text: `99 ${r.skill}`, at: r.occurred_at, nines })
  }
  // The row on the page: each player's newest, so one person's good day does not fill it.
  const recent99 = recent99Rows.rows
    .filter((r) => byId.has(r.player_id))
    .sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at))
    .slice(0, 8)
    .map(nineCard)
  // Behind "See more 99s": every one of them, newest first.
  const { rows: feedRows } = await pool.query(
    `SELECT player_id, skill, occurred_at
     FROM player_milestones
     WHERE milestone_type = 'skill_level' AND value = 99 AND occurred_at IS NOT NULL AND player_id = ANY($1::int[])
     ORDER BY occurred_at DESC, player_id, skill
     LIMIT $2`,
    [[...byId.keys()], NINE_FEED],
  )
  const nineFeed = feedRows.filter((r) => byId.has(r.player_id)).map(nineCard)
  // How many have congratulated each of those 99s.
  const { rows: nineCheers } = await pool.query(
    `SELECT player_id, skill, COUNT(*)::int AS n FROM milestone_cheers WHERE milestone_type = 'skill_level' AND value = 99 AND player_id = ANY($1::int[]) GROUP BY player_id, skill`,
    [[...new Set([...recent99, ...nineFeed].map((c) => c.id))]],
  )
  for (const c of [...recent99, ...nineFeed]) c.featured.cheers = nineCheers.find((r) => r.player_id === c.id && r.skill === c.featured.skill)?.n || 0

  // Keep the tally of "Top gainer today" days up to date, and note the leader's record
  // (a failure here must never break the page).
  let topGainer = null
  try {
    await recordTopGainer(players)
    // The first champion on the page is today's leader (the game day), the same one the daily tally counts.
    const lead = pickTopGainer(players, 'day')
    if (lead) {
      const stats = await getTopGainerStats(lead.player)
      if (stats.days) topGainer = { username: lead.player.username, ...stats }
    }
  } catch (err) {
    console.error('[top-gainer] could not record:', err.message)
  }

  const { activity, olderActivity } = await getActivity(byId)
  const insights = await insightsCopy.get(() => buildInsights({ players, activity, byId }))

  // Everyone tracked, by name: the normal characters (the lists here) plus names that only exist on Hardcore Worlds.
  // Added today is measured like every other "today" on the page: since 6 AM.
  const counted = [await queryTrackedCounts()]

  const { rows: cheered } = await pool.query(
    `SELECT player_id, COUNT(*)::int AS n FROM milestone_cheers WHERE milestone_type = $1 AND value = $2 AND player_id = ANY($3::int[]) GROUP BY player_id`,
    [CHAMPION_CHEER, gameDayNumber(), championsToday(players).map((p) => p.id)],
  )

  const found = {
    generatedAt: new Date().toISOString(),
    championDay: gameDayNumber(),
    championCheers: Object.fromEntries(cheered.map((r) => [r.player_id, r.n])),
    trackedTotal: counted[0].n,
    trackedToday: counted[0].today,
    players: players.map(compact),
    activity,
    olderActivity,
    recentlyTracked,
    recent99,
    topWeek: gainsBy('week'),
    topMonth: gainsBy('month'),
    approachingMax,
    insights,
    topGainer,
  }
  // Sent only when asked for (/discover/nines): not enumerable, so it stays out of every other Discover answer.
  return Object.defineProperty(found, 'nineFeed', { value: nineFeed })
}

/** Case-insensitive partial RSN match among tracked players, with enough detail to show a useful suggestion row. */
/**
 * With `both`, a name that has a normal and a Hardcore Worlds character gives two rows (normal first, `hasBoth` set on each) so the search can let
 * the person pick one; otherwise one row per name, as before.
 */
export async function searchPlayers(rawQuery, { both = false, short = false } = {}) {
  const q = String(rawQuery || '').trim().slice(0, 12)
  if (q.length < (short ? 1 : 2)) return []
  const escaped = q.replace(/[\\%_]/g, (c) => `\\${c}`)
  const { rows } = await pool.query(
    `SELECT p.id, p.username, p.display_name, p.badge
     FROM players p
     WHERE p.username ILIKE $1 ESCAPE '\\'
       -- Normal characters, plus names that only exist on Hardcore Worlds (a name with both is found once, as the normal one).
       ${both ? '' : "AND (p.mode = 'main' OR NOT EXISTS (SELECT 1 FROM players m WHERE m.username = p.username AND m.mode = 'main'))"}
     ORDER BY (lower(p.username) = lower($2)) DESC, (p.username ILIKE $3 ESCAPE '\\') DESC, p.username ASC, (p.mode = 'hardcore') ASC
     LIMIT ${both ? 10 : 8}`,
    // A single letter (asked for with `short`) only matches the start of a name: anywhere in it would be nearly everyone.
    [q.length < 2 ? `${escaped}%` : `%${escaped}%`, q, `${escaped}%`],
  )
  if (!rows.length) return []
  // Level, XP, rank and this week's gain come from the same query the rest of the site uses, so a suggestion can
  // never disagree with the player's own page.
  const detail = new Map((await listPlayers({ ids: rows.map((r) => r.id) })).map((p) => [p.id, p]))
  // A claim is on the name, not a character: either character of a claimed name counts as claimed.
  const claimedNames = new Set(
    (
      await pool.query(
        `SELECT DISTINCT p.username FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.status = 'verified' AND p.username = ANY($1::text[])`,
        [rows.map((r) => r.username)],
      )
    ).rows.map((r) => r.username),
  )
  return rows.map((r) => {
    const d = detail.get(r.id)
    const latest = d?.latest
    // The skill icon for the avatar: highest level, ties broken by XP (same rule as the profile page).
    const top = Object.entries(latest?.skills || {}).sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp)[0]
    return {
      username: r.username,
      displayName: r.display_name,
      // 'hardcore' for a Hardcore Worlds character (its stats are not from the main hiscores).
      mode: d?.mode || 'main',
      // The name has a character on both the normal and the Hardcore Worlds hiscores (only set when both rows are asked for).
      hasBoth: both && rows.some((o) => o.username === r.username && o.id !== r.id),
      badge: r.badge,
      claimed: Boolean(d?.claimed) || claimedNames.has(r.username),
      overallLevel: latest?.overallLevel ?? null,
      overallXp: latest?.overallXp ?? null,
      overallRank: latest?.overallRank > 0 ? latest.overallRank : null,
      topSkill: top ? top[0] : null,
      weekGain: d?.gains?.week?.xp > 0 ? d.gains.week.xp : 0,
    }
  })
}
