import { pool } from '../db.js'
import { getLatestSnapshot } from './players.service.js'
import { milestoneSlug, parseMilestoneSlug } from '../utils/milestoneShare.js'

/**
 * What the card for a big milestone other than a 99 shows (200M XP in a skill, total level 2,000 and up, 1B and 2B total XP), or null when the
 * name is not one of those or the player is not there yet (a card is never drawn for something not earned):
 * { displayName, type, skill, value, slug, xp, level, rank, reachedAt }.
 */
export async function getMilestoneCard(player, rawSlug, { preview = false } = {}) {
  const m = parseMilestoneSlug(rawSlug)
  // A 99 has its own card and link (see level99.service.js).
  if (!m || m.type === 'skill_level') return null
  const latest = await getLatestSnapshot(player.id)
  const s = m.skill ? latest?.skills?.[m.skill] : null
  const now = m.type === 'skill_xp' ? Number(s?.xp) || 0 : m.type === 'total_level' ? Number(latest?.overallLevel) || 0 : Number(latest?.overallXp) || 0
  // Development only (the production image sets NODE_ENV=production): a preview of the card before it is earned.
  const trying = preview && process.env.NODE_ENV !== 'production'
  if (now < m.value && !trying) return null
  const { rows } = await pool.query('SELECT occurred_at FROM player_milestones WHERE player_id = $1 AND milestone_type = $2 AND skill = $3 AND value = $4', [player.id, m.type, m.skill, m.value])
  const rank = m.skill ? s?.rank : latest?.overallRank
  return {
    displayName: player.displayName,
    ...m,
    slug: milestoneSlug(m),
    xp: Math.max(Number(m.skill ? s?.xp : latest?.overallXp) || 0, trying && m.type !== 'total_level' ? m.value : 0),
    level: m.skill ? null : Math.max(Number(latest?.overallLevel) || 0, trying && m.type === 'total_level' ? m.value : 0),
    rank: rank > 0 ? Number(rank) : null,
    reachedAt: rows[0]?.occurred_at || (trying ? new Date() : null),
  }
}
