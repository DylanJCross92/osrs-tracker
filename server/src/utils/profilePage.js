import { isThemeKey } from './profileThemes.js'

// Rules for what an owner may put on their profile. Everything is plain text (profiles carry no links);
// pictures must really be JPEG, PNG or WebP and small. Pure functions so they can be tested.
export const MAX_BIO = 300
export const MAX_AVATAR_BYTES = 150_000

// Control characters and line breaks collapse to a space, so a bio is always one tidy paragraph.
const plain = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')

// An achievement key looks like "skill_level:Mining:99", "total_level::2000" or "skill_xp:Fishing:200000000".
export const ACHIEVEMENT_KEY = /^[a-z_]{3,20}:[A-Za-z]{0,12}:\d{1,12}$/

/** Keeps the known fields with valid values. A missing field stays missing so a partial save never wipes the rest. */
// The kinds of account a profile can say it is (see src/data/builds.js).
export const PAGE_BUILDS = ['main', 'skiller', 'pure', 'zerker']
export const PAGE_IRON_KINDS = ['standard', 'hardcore', 'ultimate', 'group']

export function sanitizeProfilePage(input) {
  const out = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out
  if ('bio' in input) out.bio = plain(input.bio, MAX_BIO)
  // '' clears the pin; anything that is not shaped like an achievement key is treated as clearing too.
  if ('pinnedAchievement' in input) out.pinnedAchievement = typeof input.pinnedAchievement === 'string' && ACHIEVEMENT_KEY.test(input.pinnedAchievement.trim()) ? input.pinnedAchievement.trim() : ''
  if ('build' in input) out.build = PAGE_BUILDS.includes(input.build) ? input.build : 'main'
  // Anything that is not a theme ('' or 'classic') goes back to the site's own colours. Whether it is unlocked is checked when saving.
  if ('theme' in input) out.theme = isThemeKey(input.theme) ? input.theme : ''
  // null (or anything else) says it is not an ironman.
  if ('ironKind' in input) out.ironKind = PAGE_IRON_KINDS.includes(input.ironKind) ? input.ironKind : null
  return out
}

/** The image type of a buffer judged by its first bytes (never by what the uploader claimed), or null. */
export function sniffImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  return null
}
