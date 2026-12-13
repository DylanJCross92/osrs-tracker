// The colour themes for claimed profiles: their names, colours and banner, and how to say what unlocks each. Whether a theme is unlocked is
// decided by the server (server/src/utils/profileThemes.js, which has the same keys).
import { capeImage } from '@/utils/capeImage'
import { SKILL_NAMES } from '@/utils/osrsSkills'

export { capeImage }

const XP_200M = 200_000_000
const ETERNAL_WINS = 10
const fmt = (n) => Math.floor(n).toLocaleString('en-US')
const short = (n) => (n >= 1e9 ? `${(Math.floor(n / 1e7) / 100).toFixed(2)}B` : n >= 1e6 ? `${(Math.floor(n / 1e5) / 10).toFixed(1)}M` : fmt(n))
const level = (f, s) => Number(f.skills?.[s]?.level) || 1
const xp = (f, s) => Number(f.skills?.[s]?.xp) || 0
const maxedCount = (f) => SKILL_NAMES.filter((s) => level(f, s) >= 99).length

// Each skill after its cape: the ground it sets the page on [hue, saturation], its accent [hue, saturation], and the colours of the cape
// itself [cloth, emblem] for the little figure in the scene.
const SKILLS = {
  Attack: [[8, 66], [44, 72], ['#8c2a1c', '#d9a93f']],
  Defence: [[232, 42], [222, 70], ['#8790d2', '#eceaf4']],
  Strength: [[150, 50], [34, 62], ['#35785a', '#dcc29a']],
  Hitpoints: [[352, 14], [8, 82], ['#d9d3cf', '#d2432c']],
  Ranged: [[76, 54], [66, 52], ['#687f28', '#d4c07a']],
  Prayer: [[262, 10], [48, 58], ['#e4dfe2', '#c9c4d8']],
  Magic: [[232, 44], [42, 58], ['#bdb29c', '#2c3aa0']],
  Cooking: [[283, 56], [40, 56], ['#6d2a86', '#d8bc72']],
  Woodcutting: [[40, 42], [100, 52], ['#ab9255', '#4f9a35']],
  Fletching: [[188, 62], [68, 54], ['#17606c', '#c8c85a']],
  Fishing: [[213, 46], [205, 72], ['#8fb0d6', '#5d6b7c']],
  Firemaking: [[26, 74], [45, 94], ['#d27d22', '#f7d548']],
  Crafting: [[24, 42], [32, 46], ['#8e6844', '#e6ded0']],
  Smithing: [[62, 12], [210, 28], ['#66664f', '#c8ccd2']],
  Mining: [[84, 10], [32, 62], ['#6c6e5c', '#c9a46a']],
  Herblore: [[114, 62], [96, 58], ['#277d1d', '#a9d98c']],
  Agility: [[237, 52], [46, 66], ['#33379a', '#d9d2b8']],
  Thieving: [[314, 36], [322, 50], ['#8a4478', '#241a22']],
  Slayer: [[345, 8], [2, 68], ['#2b2527', '#b3342a']],
  Farming: [[112, 44], [80, 56], ['#3b7532', '#b7cfe0']],
  Runecraft: [[70, 9], [28, 88], ['#c9c8bd', '#e08a2c']],
  Hunter: [[48, 28], [36, 50], ['#857a50', '#e2d3b4']],
  Construction: [[34, 24], [38, 42], ['#c0ad8e', '#6f6a62']],
  Sailing: [[208, 54], [192, 56], ['#3a76a8', '#dfe8ef']],
}
const GOLD_TRIM = '#e8bd55'

// `style` sets how deep the colours go: 'plain' for most, 'mastery' (a darker ground and richer trim) for the rarest. `scene` names what is
// drawn behind the profile header (see themeScenes.js).
const theme = (key, group, name, [hue, sat], extra = {}) => ({ key, group, name, hue, sat, accentHue: hue, accentSat: sat, style: 'plain', scene: '', ...extra })
const skillTheme = (skill, rare) => {
  const [ground, [accentHue, accentSat], [cloth, emblem]] = SKILLS[skill]
  const key = `${rare ? 'skill200' : 'skill99'}:${skill}`
  return theme(key, rare ? '200m' : '99', rare ? `200M ${skill}` : `${skill} cape`, ground, {
    skill, scene: skill, accentHue, accentSat, style: rare ? 'mastery' : 'plain',
    cape: { cloth, trim: rare ? GOLD_TRIM : emblem, icon: capeImage(skill, { trimmed: rare }), render: capeImage(skill, { trimmed: rare, detail: true }) },
    earned: rare ? `200M ${skill} XP` : `99 ${skill}`,
    how: rare ? `Earn 200M ${skill} XP` : `Reach 99 ${skill}`,
    progress: rare ? (f) => `${short(Math.max(0, XP_200M - xp(f, skill)))} XP to go` : (f) => `Level ${level(f, skill)} now`,
  })
}
const MAX_CAPE = { cloth: '#a33a2a', trim: '#e8bd55', icon: capeImage('Max'), render: capeImage('Max', { detail: true }) }

export const THEMES = [
  theme('midnight', 'open', 'Midnight', [222, 38]),
  theme('plum', 'open', 'Plum', [292, 32]),
  theme('stone', 'open', 'Stone', [32, 5]),
  theme('firekeeper', 'fire', 'Firekeeper', [22, 88], { scene: 'firekeeper', earned: 'Won a campfire', how: 'Be the Firekeeper of any campfire', progress: () => 'No campfire wins yet' }),
  theme('eternal', 'fire', 'Eternal flame', [12, 92], { scene: 'eternal', style: 'mastery', earned: `Won ${ETERNAL_WINS} campfires`, how: `Win ${ETERNAL_WINS} campfires`, progress: (f) => `${fmt(f.fireWins || 0)} of ${ETERNAL_WINS} wins` }),
  theme('total2000', 'milestone', 'Veteran', [168, 42], { scene: 'veteran', earned: '2,000 total level', how: 'Reach 2,000 total level', progress: (f) => `${fmt(Math.max(0, 2000 - (f.overallLevel || 0)))} levels to go` }),
  theme('billion', 'milestone', 'Billionaire', [46, 90], { scene: 'billion', earned: '1B total XP', how: 'Earn 1B total XP', progress: (f) => `${short(Math.max(0, 1e9 - (f.overallXp || 0)))} XP to go` }),
  theme('combat126', 'milestone', 'Max combat', [2, 78], { scene: 'combat', earned: 'Combat level 126', how: 'Reach combat level 126', progress: (f) => `Combat ${f.combat || 3} now` }),
  theme('maxed', 'milestone', 'Max cape', [352, 78], { scene: 'maxed', cape: MAX_CAPE, style: 'mastery', earned: 'Every skill at 99', how: 'Get every skill to 99', progress: (f) => `${maxedCount(f)} of ${SKILL_NAMES.length} skills at 99` }),
  ...SKILL_NAMES.map((s) => skillTheme(s, false)),
  ...SKILL_NAMES.map((s) => skillTheme(s, true)),
]

/**
 * Which cape a player wears for a skill theme, from their own skills ({ Attack: { level, xp }, ... }):
 *  - 'mastery' for the 200M theme (the one that shows off 200M XP in the skill),
 *  - 'trimmed' for the 99 theme with 99 in two or more skills (the trimmed cape needs more than the one),
 *  - 'plain' for the 99 theme otherwise: 99 in just that skill, or still working towards it.
 * Picking the 99 theme never shows the 200M treatment, even for someone who has the XP.
 */
export function capeTier(theme, skills) {
  if (!theme?.skill) return null
  if (theme.group === '200m') return 'mastery'
  return SKILL_NAMES.filter((s) => level({ skills }, s) >= 99).length >= 2 ? 'trimmed' : 'plain'
}

/** The theme with its cape as that player wears it (see capeTier). Themes without a cape come back as they are. */
export function dressTheme(theme, skills) {
  const tier = capeTier(theme, skills)
  if (!tier || !theme.cape) return theme
  const trimmed = tier !== 'plain'
  const cape = {
    ...theme.cape,
    tier,
    trim: trimmed ? GOLD_TRIM : SKILLS[theme.skill][2][1],
    icon: capeImage(theme.skill, { trimmed }),
    render: capeImage(theme.skill, { trimmed, detail: true }),
  }
  return { ...theme, cape, earned: tier === 'mastery' ? `200M ${theme.skill} XP` : theme.earned }
}

const BY_KEY = new Map(THEMES.map((t) => [t.key, t]))
export const themeByKey = (key) => BY_KEY.get(key) || null

/** [r, g, b] (0 to 255) for a hue in degrees and a saturation and lightness in percent. */
export function hslRgb(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`

/** The site's colour variables (see :root in main.css) as a theme sets them. */
export function themeVars(t) {
  const { hue: h, sat: s } = t
  const deep = t.style === 'mastery'
  const c = (sat, light) => hex(hslRgb(h, Math.min(100, sat), light))
  const a = t.accentHue
  const accent = Math.min(94, deep ? t.accentSat + 14 : t.accentSat)
  // Blues and violets look darker than other hues at the same lightness, so theirs is raised to stay readable.
  const lift = a >= 205 && a <= 295 ? 6 : 0
  const gold = hslRgb(a, accent, (deep ? 66 : 64) + lift)
  const bright = hslRgb(a, accent, (deep ? 78 : 74) + lift)
  const edge = hslRgb(h, s * (deep ? 0.6 : 0.34), deep ? 3.5 : 4.5)
  return {
    '--bg': c(s * (deep ? 0.52 : 0.3), deep ? 6.5 : 7.5),
    '--bg-edge': hex(edge),
    '--bg-edge-rgb': edge.join(', '),
    '--bg-glow': c(s * (deep ? 0.72 : 0.42), deep ? 17 : 12.5),
    '--panel': c(s * (deep ? 0.46 : 0.28), deep ? 10 : 10.5),
    '--panel-alt': c(s * (deep ? 0.46 : 0.28), 13.5),
    '--border': c(s * (deep ? 0.55 : 0.32), deep ? 22 : 19.5),
    '--border-strong': c(s * (deep ? 0.58 : 0.34), deep ? 34 : 29),
    '--text': c(s * 0.35, 91),
    '--muted': c(s * 0.2, 66),
    '--gold': hex(gold),
    '--gold-bright': hex(bright),
    '--gold-ink': c(30, 8),
    '--gold-rgb': gold.join(', '),
    '--gold-bright-rgb': bright.join(', '),
  }
}

/** The little square of colour that stands for a theme where it is picked (no theme: the site's own gold). */
export function themeSwatch(t) {
  if (!t) return { background: 'linear-gradient(135deg, #f0c976 50%, #211c14 50%)' }
  const v = themeVars(t)
  return { background: `linear-gradient(135deg, ${v['--gold-bright']} 50%, ${v['--bg-glow']} 50%)` }
}
