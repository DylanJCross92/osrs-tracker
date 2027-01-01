// How the leaderboards filter, rank and word themselves. Pure functions; the page is views/LeaderboardView.vue.
import { activityLabel, groupActivities, isBoss, isClue } from '@/utils/hiscoreActivities'
import { formatXp } from '@/utils/osrsSkills'

export const METRICS = [
  { key: 'gains', label: 'XP gained' },
  { key: 'xp', label: 'Total XP' },
  { key: 'level', label: 'Total level' },
  { key: 'boss', label: 'Bosses & clues' },
  // Only for Hardcore Worlds: how long the current life has lasted, and how many times a character has started again.
  { key: 'life', label: 'Longest life', hardcore: true },
  { key: 'resets', label: 'Most resets', hardcore: true },
]
export const PERIODS = [
  { key: 'day', label: 'Today', words: 'today' },
  { key: 'week', label: '7 days', words: 'in the last 7 days' },
  { key: 'month', label: '30 days', words: 'in the last 30 days' },
]
export const TYPES = [
  { key: 'all', label: 'All accounts' },
  { key: 'regular', label: 'Regular', words: 'regular accounts' },
  // Every sort of ironman together; the three after it are each one sort.
  { key: 'iron', label: 'Ironman', words: 'ironmen' },
  { key: 'hardcore', label: 'Hardcore ironman', words: 'hardcore ironmen' },
  { key: 'ultimate', label: 'Ultimate', words: 'ultimate ironmen' },
  { key: 'group', label: 'Group ironman', words: 'group ironmen' },
]
export const BUILD_FILTERS = [
  { key: 'all', label: 'All builds' },
  { key: 'main', label: 'Mains', words: 'mains' },
  { key: 'skiller', label: 'Level 3 skillers', words: 'level 3 skillers' },
  { key: 'pure', label: '1 Defence pures', words: '1 Defence pures' },
  { key: 'zerker', label: 'Zerkers', words: 'zerkers' },
  { key: 'f2p', label: 'Free-to-play', words: 'free-to-play accounts' },
]
const TYPE_TAGS = { ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' }
const BUILD_TAGS = { skiller: 'Skiller', pure: 'Pure', zerker: 'Zerker' }

export const typeOf = (p) => p.accountType || 'regular'
export const buildOf = (p) => p.build || 'main'

export function matchesType(p, key) {
  if (key === 'all') return true
  return key === 'iron' ? typeOf(p) !== 'regular' : typeOf(p) === key
}
export function matchesBuild(p, key) {
  if (key === 'all') return true
  return key === 'f2p' ? Boolean(p.freeToPlay) : buildOf(p) === key
}

/** The words for what marks an account out, e.g. ['Hardcore ironman', 'Skiller', 'F2P']; empty for an ordinary one. */
export function accountTags(p) {
  return [TYPE_TAGS[typeOf(p)], BUILD_TAGS[buildOf(p)], p.freeToPlay ? 'F2P' : null].filter(Boolean)
}

const DAY_MS = 86_400_000
const daysSince = (iso, now) => (iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY_MS)) : 0)

/** What a player scores on a board. view: { metric, period, skill, scores: { playerId: score }, now }. */
export function valueOf(p, { metric, period = 'day', skill = 'Overall', scores = {}, now = Date.now() }) {
  if (metric === 'gains') return (skill === 'Overall' ? p.gains?.[period]?.xp : p.skillGains?.[period]?.[skill]) || 0
  if (metric === 'xp') return (skill === 'Overall' ? p.overallXp : p.skillLevels?.[skill]?.xp) || 0
  if (metric === 'boss') return scores[p.id] || 0
  if (metric === 'life') return p.status === 'left' ? 0 : daysSince(p.lifeStartedAt, now)
  if (metric === 'resets') return p.resets || 0
  return p.overallLevel || 0
}

/** Everyone, best first, with their place: [{ p, value, rank }]. Level ties go to the one with more XP. */
export function rankPlayers(players, view) {
  return players
    .map((p) => ({ p, value: valueOf(p, view) }))
    .sort((a, b) => b.value - a.value || (b.p.overallXp || 0) - (a.p.overallXp || 0))
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

/**
 * Every account type and build, each with the other choice applied: { type: [{ key, label, count, leader }], build: [...] }, where
 * leader is the best row on this board ({ p, value, rank }) or null when nobody in that group has anything on it.
 */
export function kindLeaders(players, view, { type = 'all', build = 'all' } = {}) {
  const group = (filters, pool, match) =>
    filters.map(({ key, label }) => {
      const inside = pool.filter((p) => match(p, key))
      const best = rankPlayers(inside, view)[0]
      return { key, label, count: inside.length, leader: best && (view.metric === 'life' || best.value > 0) ? best : null }
    })
  return {
    type: group(TYPES, players.filter((p) => matchesBuild(p, build)), matchesType),
    build: group(BUILD_FILTERS, players.filter((p) => matchesType(p, type)), matchesBuild),
  }
}

/** The headline's words: what comes before the board's name, and the name itself. */
export const METRIC_WORDS = {
  gains: ['Most', 'XP gained'],
  xp: ['Most', 'total XP'],
  level: ['Highest', 'total level'],
  boss: ['Top', 'boss and clue scores'],
  life: ['Longest', 'current life'],
  resets: ['Most', 'resets'],
}

/** How many of the ranked have something to show. A life that started today still counts as a life. */
export const scoringCount = (rows, metric) => (metric === 'life' ? rows.length : rows.filter((r) => r.value > 0).length)

/** The figure beside a row. `short` is for the top three, where there is less room for digits. */
export function valueText(row, { metric, activity = '' }, { short = false } = {}) {
  const { value, p } = row
  if (metric === 'life') return p.status === 'left' ? 'Left' : `${value} ${value === 1 ? 'day' : 'days'}`
  if (metric === 'resets') return `${value} ${value === 1 ? 'reset' : 'resets'}`
  if (!value) return '-'
  if (metric === 'gains') return `+${formatXp(value)}`
  if (metric === 'xp') return `${short ? formatXp(value) : Math.round(value).toLocaleString('en-US')} XP`
  const unit = metric === 'level' ? '' : isBoss(activity) ? ' KC' : isClue(activity) ? ' clues' : ''
  return `${Math.round(value).toLocaleString('en-US')}${unit}`
}

/** The line under a name: { text, skill } where skill (or '') picks the icon beside it. */
export function detailOf(p, { metric, period = 'day', skill = 'Overall' }) {
  const total = p.overallLevel ? p.overallLevel.toLocaleString('en-US') : '-'
  if (metric === 'life') return { text: `Life ${p.life || 1} · total ${total}`, skill: '' }
  if (metric === 'resets') return { text: p.status === 'left' ? 'Left Hardcore Worlds' : `On life ${p.life || 1}`, skill: '' }
  if (metric === 'level') return { text: `${formatXp(p.overallXp || 0)} XP`, skill: '' }
  if (metric === 'boss') return { text: `Total ${total}${p.combatLevel ? ` · combat ${Math.floor(p.combatLevel)}` : ''}`, skill: '' }
  if (skill !== 'Overall') {
    const level = p.skillLevels?.[skill]?.level
    return level ? { text: `Level ${level} ${skill}`, skill } : { text: '', skill: '' }
  }
  const top = metric === 'gains' ? p.gains?.[period]?.topSkill : ''
  if (top) return { text: `Mostly ${top}`, skill: top }
  return { text: p.overallLevel ? `Total level ${total}` : '', skill: '' }
}

/** The board's name, e.g. "Most Mining XP gained today". */
export function boardTitle({ metric, period = 'day', skill = 'Overall', activity = '' }) {
  const of = skill === 'Overall' ? '' : `${skill} `
  if (metric === 'gains') return `Most ${of}XP gained ${PERIODS.find((p) => p.key === period)?.words || ''}`.trim()
  if (metric === 'xp') return `Most ${skill === 'Overall' ? 'total' : skill} XP`
  if (metric === 'boss') {
    if (!activity) return 'Bosses and clues'
    return isBoss(activity) ? `${activityLabel(activity)} kill count` : activityLabel(activity)
  }
  if (metric === 'life') return 'Longest current life'
  if (metric === 'resets') return 'Most resets'
  return 'Highest total level'
}

/** Who is being compared, e.g. "Ironmen · level 3 skillers"; `friends` narrows it to you and your friends. */
export function boardCrowd({ type = 'all', build = 'all', friends = false }) {
  const words = [TYPES.find((t) => t.key === type)?.words, BUILD_FILTERS.find((b) => b.key === build)?.words].filter(Boolean).join(' · ')
  if (friends) return `You and your friends${words ? ` · ${words}` : ''}`
  return words ? words[0].toUpperCase() + words.slice(1) : 'Everyone'
}

/**
 * Where one player stands: { rank, of, row, ahead, gap } when they score; { row, rank: 0 } when on the board with nothing yet;
 * null when the board's filters leave them out. `ahead` is the next player up, `gap` how far in front they are.
 */
export function standingOf(rows, username, metric) {
  const key = String(username || '').toLowerCase()
  const at = rows.findIndex((r) => r.p.username.toLowerCase() === key)
  if (!key || at < 0) return null
  const row = rows[at]
  const of = scoringCount(rows, metric)
  if (at >= of) return { row, rank: 0, of, ahead: null, gap: 0 }
  const ahead = at > 0 ? rows[at - 1] : null
  return { row, rank: row.rank, of, ahead, gap: ahead ? ahead.value - row.value : 0 }
}

/** The gap to the player ahead, in the board's own units: "90K XP", "3 levels", "12 KC". */
export function gapText(gap, { metric, activity = '' }) {
  if (!gap) return ''
  const n = Math.round(gap).toLocaleString('en-US')
  const plural = (word) => `${n} ${gap === 1 ? word : `${word}s`}`
  if (metric === 'gains' || metric === 'xp') return `${formatXp(gap)} XP`
  if (metric === 'level') return plural('level')
  if (metric === 'life') return plural('day')
  if (metric === 'resets') return plural('reset')
  return isBoss(activity) ? `${n} KC` : isClue(activity) ? plural('clue') : n
}

/** The activity picker's groups from the server's list, and which to open on. */
export function activityChoices(list) {
  const { bosses, clues, others } = groupActivities((list || []).map((a) => ({ ...a, score: a.players, gains: {} })))
  const groups = [
    { label: 'Clue scrolls', items: clues },
    { label: 'Bosses', items: bosses.sort((a, b) => a.name.localeCompare(b.name)) },
    { label: 'Other', items: others },
  ].filter((g) => g.items.length)
  const first = clues.find((c) => c.name === 'Clue Scrolls (all)') || groups[0]?.items[0]
  return { groups, first: first?.name || '' }
}
