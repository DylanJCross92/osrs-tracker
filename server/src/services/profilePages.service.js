import { pool } from '../db.js'
import { MAX_AVATAR_BYTES, sanitizeProfilePage, sniffImageType } from '../utils/profilePage.js'
import { getProfileAchievements } from './milestones.service.js'
import { getLatestSnapshot } from './players.service.js'
import { getKept } from './campfires.service.js'
import { checkAccountTypeSoon } from './accountType.service.js'
import { combatLevelFromSkills } from '../utils/combat.js'
import { themeUnlocked, unlockedThemes } from '../utils/profileThemes.js'

export class PageError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

/** Whether this account owns this profile (a verified claim). */
export async function isOwner(userId, playerId) {
  const { rows } = await pool.query(`SELECT 1 FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.user_id = $1 AND c.status = 'verified' AND p.username = (SELECT username FROM players WHERE id = $2)`, [userId, playerId])
  return rows.length > 0
}

/** The public parts of a profile's page. Everything has an empty default, so an uncustomised profile returns a blank page. */
export async function getProfilePage(playerId) {
  // The theme only shows while the profile is claimed.
  const { rows } = await pool.query(
    `SELECT bio, links, pinned_achievement, build, iron_kind, (avatar IS NOT NULL) AS has_avatar, extract(epoch from avatar_updated_at)::bigint AS avatar_v,
            CASE WHEN EXISTS (SELECT 1 FROM profile_claims c JOIN players claimed ON claimed.id = c.player_id JOIN players this ON this.username = claimed.username
                              WHERE this.id = $1 AND c.status = 'verified') THEN theme END AS theme
     FROM profile_pages WHERE player_id = $1`,
    [playerId],
  )
  const r = rows[0]
  return {
    bio: r?.bio || '',
    links: r?.links || [],
    pinnedAchievement: r?.pinned_achievement || null,
    build: r?.build || 'main',
    ironKind: r?.iron_kind || null,
    theme: r?.theme || null,
    hasAvatar: Boolean(r?.has_avatar),
    avatarV: r?.has_avatar ? Number(r.avatar_v) : null,
  }
}

/** Saves the fields that were sent (after cleaning them). */
export async function saveProfilePage(playerId, input) {
  const patch = sanitizeProfilePage(input)
  // Only an achievement the profile has really earned can be pinned.
  if (patch.pinnedAchievement) {
    const { achievements } = await getProfileAchievements(playerId)
    if (!achievements.some((a) => a.key === patch.pinnedAchievement && a.completed)) throw new PageError('You can only pin an achievement this profile has earned.')
  }
  // Only a theme the player has unlocked can be worn.
  if (patch.theme) {
    const player = await playerName(playerId)
    if (!themeUnlocked(patch.theme, await themeFacts(player))) throw new PageError('That theme is not unlocked yet.')
  }
  const hasPinned = 'pinnedAchievement' in patch
  await pool.query(
    `INSERT INTO profile_pages (player_id, bio, links, pinned_achievement)
     VALUES ($1, COALESCE($2, ''), COALESCE($3::jsonb, '[]'::jsonb), $5::text)
     ON CONFLICT (player_id) DO UPDATE SET
       bio = COALESCE($2, profile_pages.bio),
       links = COALESCE($3::jsonb, profile_pages.links),
       pinned_achievement = CASE WHEN $4::boolean THEN $5::text ELSE profile_pages.pinned_achievement END,
       updated_at = now()`,
    [playerId, patch.bio ?? null, patch.links ? JSON.stringify(patch.links) : null, hasPinned, hasPinned && patch.pinnedAchievement ? patch.pinnedAchievement : null],
  )
  // The kind of account, written only when it was sent.
  if ('build' in patch || 'ironKind' in patch) {
    await pool.query(
      `INSERT INTO profile_pages (player_id, build, iron_kind) VALUES ($1, $2::text, $3::text)
       ON CONFLICT (player_id) DO UPDATE SET
         build = CASE WHEN $4::boolean THEN $2::text ELSE profile_pages.build END,
         iron_kind = CASE WHEN $5::boolean THEN $3::text ELSE profile_pages.iron_kind END,
         updated_at = now()`,
      [playerId, patch.build ?? null, patch.ironKind ?? null, 'build' in patch, 'ironKind' in patch],
    )
  }
  if ('ironKind' in patch && patch.ironKind) {
    // Saying it is an ironman is a reason to read the hiscores again now, so the ranks come from the right table straight away.
    await pool.query("UPDATE players SET account_type_checked_at = NULL WHERE id = $1 AND (account_type IS NULL OR account_type = 'regular')", [playerId])
    checkAccountTypeSoon(playerId)
  }
  if ('theme' in patch) {
    await pool.query(
      `INSERT INTO profile_pages (player_id, theme) VALUES ($1, $2::text)
       ON CONFLICT (player_id) DO UPDATE SET theme = $2::text, updated_at = now()`,
      [playerId, patch.theme || null],
    )
  }
  return getProfilePage(playerId)
}

async function playerName(playerId) {
  const { rows } = await pool.query('SELECT id, username FROM players WHERE id = $1', [playerId])
  return rows[0]
}

/** What theme unlocks are judged on: the player's latest hiscores and how many campfires they have won. */
async function themeFacts(player) {
  // Yesterday's fires are written down when first asked for, so ask before counting.
  await getKept(player.username).catch((err) => console.error(`[themes] yesterday's fires could not be read: ${err.message}`))
  const [latest, { rows }] = await Promise.all([getLatestSnapshot(player.id), pool.query('SELECT count(*)::int AS n FROM campfire_days WHERE keeper_id = $1', [player.id])])
  const skills = latest?.skills || {}
  return { skills, overallLevel: latest?.overallLevel || 0, overallXp: Number(latest?.overallXp) || 0, combat: combatLevelFromSkills(skills) || 0, fireWins: rows[0].n }
}

/** For the theme picker and the note about themes: { name, claimed, theme, unlocked: [keys], facts }. */
export async function getThemeChoices(player) {
  const [page, facts, claim] = await Promise.all([
    getProfilePage(player.id),
    themeFacts(player),
    pool.query(`SELECT 1 FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE p.username = $1 AND c.status = 'verified' LIMIT 1`, [player.username]),
  ])
  return { name: player.displayName || player.username, claimed: claim.rows.length > 0, theme: page.theme, unlocked: unlockedThemes(facts), facts }
}

export async function saveAvatar(playerId, buf) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new PageError('Choose an image first.')
  if (buf.length > MAX_AVATAR_BYTES) throw new PageError('That picture is too big. Try a smaller one.', 413)
  const type = sniffImageType(buf)
  if (!type) throw new PageError('Pictures must be JPEG, PNG or WebP.', 415)
  await pool.query(
    `INSERT INTO profile_pages (player_id, avatar, avatar_type, avatar_updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (player_id) DO UPDATE SET avatar = $2, avatar_type = $3, avatar_updated_at = now(), updated_at = now()`,
    [playerId, buf, type],
  )
}

export async function removeAvatar(playerId) {
  await pool.query('UPDATE profile_pages SET avatar = NULL, avatar_type = NULL, avatar_updated_at = NULL, updated_at = now() WHERE player_id = $1', [playerId])
}

export async function getAvatar(playerId) {
  const { rows } = await pool.query('SELECT avatar, avatar_type, extract(epoch from avatar_updated_at)::bigint AS v FROM profile_pages WHERE player_id = $1 AND avatar IS NOT NULL', [playerId])
  return rows[0] ? { data: rows[0].avatar, type: rows[0].avatar_type, version: Number(rows[0].v) } : null
}

/** Owner-only wipe for the site's admins: removes all custom content from a profile. */
export async function resetProfilePage(playerId) {
  await pool.query('DELETE FROM profile_pages WHERE player_id = $1', [playerId])
}
