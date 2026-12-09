// What kind of account a player is, for the leaderboards: the account type (regular, or which sort of ironman) and the build (skiller, pure,
// zerker, free-to-play). Pure functions. The builds and their limits mirror src/data/builds.js on the site (the server image does not include the
// site's source); tests/server/accountKind.spec.js keeps the two in step.

const MEMBERS_SKILLS = ['Fletching', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Hunter', 'Construction', 'Sailing']

export const BUILD_CAPS = {
  skiller: { Attack: 1, Strength: 1, Defence: 1, Ranged: 1, Prayer: 1, Magic: 1, Slayer: 1, Hitpoints: 10 },
  pure: { Defence: 1, Prayer: 52 },
  zerker: { Defence: 45, Prayer: 52 },
}

// The hiscores leave low skills out, so these ask for enough to be sure the account is really being played that way.
const SKILLER_MIN_TOTAL = 100
const PURE_MIN_OFFENCE = 40
const ZERKER_MIN_STRENGTH = 60
const F2P_MIN_TOTAL = 300
// Levels in the overall that no listed skill accounts for: more than this and some members skill may simply be too low to be listed.
const F2P_MAX_HIDDEN = 10

const levelOf = (skills, name) => Number(skills?.[name]?.level) || 1
const fits = (skills, build) => Object.entries(BUILD_CAPS[build]).every(([name, cap]) => levelOf(skills, name) <= cap)

/** 'skiller', 'pure', 'zerker' or 'main'. What the owner says wins while the levels still fit it; otherwise the levels speak. */
export function buildFromStats(skills, overallLevel = 0, declared = null) {
  if (!skills || !Object.keys(skills).length) return 'main'
  if (BUILD_CAPS[declared] && fits(skills, declared)) return declared
  if (fits(skills, 'skiller')) return overallLevel >= SKILLER_MIN_TOTAL ? 'skiller' : 'main'
  const offence = Math.max(...['Attack', 'Strength', 'Ranged', 'Magic'].map((s) => levelOf(skills, s)))
  if (fits(skills, 'pure') && offence >= PURE_MIN_OFFENCE) return 'pure'
  if (fits(skills, 'zerker') && levelOf(skills, 'Defence') >= 40 && levelOf(skills, 'Strength') >= ZERKER_MIN_STRENGTH) return 'zerker'
  return 'main'
}

/** True when no members-only skill has ever been trained (and the account has been played enough to say so). */
export function isFreeToPlay(skills, overallLevel = 0) {
  if (!skills || overallLevel < F2P_MIN_TOTAL) return false
  if (MEMBERS_SKILLS.some((s) => levelOf(skills, s) > 1)) return false
  const listed = Object.values(skills).reduce((sum, s) => sum + (Number(s?.level) || 0), 0)
  return overallLevel - listed <= F2P_MAX_HIDDEN
}

// The tables are not refreshed at the same instant (and are read a second or two apart), so an ironman playing right now can show a little more
// on one than on another. Only a gap bigger than that says an account has really left a table behind.
const TABLE_LAG = (xp) => Math.max(250_000, xp * 0.002)

/**
 * The account type from the overall XP on each table (null when the name is not on it). Every account is on the main table, so a main total well
 * ahead of the ironman one means the account has left ironman; a hardcore or ultimate table that has fallen well behind means that status was lost.
 */
export function detectAccountType({ main = null, ironman = null, hardcore = null, ultimate = null } = {}) {
  if (ironman === null) return 'regular'
  const lag = TABLE_LAG(ironman)
  if (main !== null && main - ironman > lag) return 'regular'
  if (ultimate !== null && ultimate >= ironman - lag) return 'ultimate'
  if (hardcore !== null && hardcore >= ironman - lag) return 'hardcore'
  return 'ironman'
}

/** The hiscores table an account's ranks are read from: the ironman one for an ironman, whatever its type, else the normal one (null). */
export const rankTableFor = (accountType) => (accountType === 'ironman' || accountType === 'hardcore' || accountType === 'ultimate' ? accountType : null)

const DECLARED = { standard: 'ironman', hardcore: 'hardcore', ultimate: 'ultimate', group: 'group' }

/** What the leaderboards go by: the ironman hiscores once they have been read, what the owner says until then, and always for a group ironman. */
export function accountTypeOf(detected, declaredIronKind = null) {
  const said = DECLARED[declaredIronKind] || null
  if (said === 'group' && (!detected || detected === 'regular')) return 'group'
  return detected || said || 'regular'
}
