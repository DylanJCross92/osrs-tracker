import { itemGoalById } from '@/data/itemGoals'

// The sums behind the item goals page. A drop that is "1 in N" each kill has no memory: however many kills have gone by, the next one is
// still 1 in N, so there is no such thing as being "due". What changes is the chance of having it by now, and how lucky or dry the run has been.

/** The chance, 0 to 1, of having had at least one by now after `kills` tries at 1 in `rate`. */
export function chanceByNow(rate, kills) {
  if (!(rate >= 1) || !(kills >= 0)) return 0
  if (rate === 1) return kills >= 1 ? 1 : 0
  return 1 - Math.pow(1 - 1 / rate, kills)
}

/** How many kills it takes to have a `chance` (0 to 1) of at least one. 1 in 512 reaches 50% at about 355 kills and 90% at about 1,180. */
export function killsForChance(rate, chance) {
  if (!(rate > 1) || !(chance > 0) || chance >= 1) return 0
  return Math.ceil(Math.log(1 - chance) / Math.log(1 - 1 / rate))
}

/** The odds, in words, for a goal that is a chance each kill. `kills` is how many the player has done; null when it is not known. */
export function oddsLine(rate, kills) {
  if (!(rate > 1)) return null
  const half = killsForChance(rate, 0.5)
  if (kills == null) return { chance: null, dry: null, half, nineTenths: killsForChance(rate, 0.9) }
  return { chance: chanceByNow(rate, kills), dry: kills / rate, half, nineTenths: killsForChance(rate, 0.9) }
}

/**
 * How the run is going: at 1 times the drop rate you have done exactly as many kills as the rate says, which still means only a 63% chance
 * of having had it. Past that you are "dry", below it you have only just started.
 */
export function runWord(dry) {
  if (dry == null) return ''
  if (dry < 0.25) return 'Just getting started'
  if (dry < 1) return 'Still early'
  if (dry < 2) return 'About on the drop rate'
  if (dry < 3) return 'A little dry'
  return 'Very dry'
}

const NORM = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** A player's score in one activity from the activities response ({ items: [{ name, score }] }), matching names the way the hiscores spell them. */
export function activityScore(items, activity) {
  if (!activity || !Array.isArray(items)) return null
  const want = NORM(activity)
  const hit = items.find((a) => NORM(a.name) === want)
  return hit ? Number(hit.score) || 0 : 0
}

/** The kills toward a goal: the hiscores' count for the boss, else what was typed in. */
export function killsFor(goal, item, items) {
  if (item.activity) {
    const score = activityScore(items, item.activity)
    return score == null ? null : score
  }
  return Number.isFinite(goal.kills) ? goal.kills : null
}

/** "1 in 512" */
export const rateText = (rate, approx = false) => (rate ? `${approx ? 'about ' : ''}1 in ${Math.round(rate).toLocaleString('en-US')}` : '')

/** What an item's rate is per: a kill, a raid, or whatever is opened for it. */
export const unitOf = (item) => item.unit || (item.group === 'Raids' ? 'raid' : 'kill')

/**
 * How hard an item is to get, for the pips and word beside it: { level 0-5, label, hint }. From the drop rate (a 1 in N chance per kill or raid); the capes
 * that are earned by finishing a fight are rated by the fight; an item whose rate is not one number says so instead of guessing.
 */
export function difficultyOf(item) {
  if (!item) return { level: 0, label: '', hint: '' }
  if (item.kind === 'completion') {
    if (item.challenge) return item.challenge
    return item.id === 'infernal-cape' ? { level: 5, label: 'Endgame challenge', hint: 'Earned by finishing the Inferno, not a drop.' } : { level: 4, label: 'Hard challenge', hint: 'Earned by finishing the Fight Caves, not a drop.' }
  }
  const rate = Number(item.rate)
  if (!rate) return { level: 0, label: 'Rate varies', hint: 'The drop rate depends on how the raid or fight goes, so there is no single figure.' }
  const hint = `About 1 in ${Math.round(rate).toLocaleString('en-US')} per ${unitOf(item)}.`
  if (rate <= 150) return { level: 1, label: 'Uncommon', hint }
  if (rate <= 400) return { level: 2, label: 'Rare', hint }
  if (rate <= 800) return { level: 3, label: 'Very rare', hint }
  if (rate <= 2000) return { level: 4, label: 'Extremely rare', hint }
  return { level: 5, label: 'Ultra rare', hint }
}

/**
 * Where an item sits from easiest to hardest, for sorting: by its pips, then by its drop rate, with a challenge after the drops that share its pips.
 * Null for an item whose rate is not one number, which has no place in the order.
 */
export function difficultyRank(item) {
  const { level } = difficultyOf(item)
  return level ? level * 1e7 + (Number(item.rate) || 5e6) : null
}

/** "63%" for a chance, with "99%+" rather than a rounded-up 100 when it is not quite certain. */
export function percentText(p) {
  if (p == null) return ''
  if (p >= 1) return '100%'
  if (p >= 0.995) return '99%+'
  if (p < 0.01 && p > 0) return '<1%'
  return `${Math.round(p * 100)}%`
}

const DAY = 86_400_000

/**
 * Kills a week over the last `days`, from a count's history ([{ at, score }]: a change log, oldest first). Null with less than three days of history,
 * which says too little. `days` in the answer is how many days it was actually measured over.
 */
export function weeklyPace(points, { now = Date.now(), days = 30 } = {}) {
  if (!points?.length) return null
  const start = now - days * DAY
  // The count that already held when the window opened, else the first one there is.
  const before = points.filter((p) => Date.parse(p.at) <= start).at(-1)
  const base = before || points[0]
  const span = (now - (before ? start : Date.parse(base.at))) / DAY
  if (!(span >= 3)) return null
  return { perWeek: (Math.max(0, points.at(-1).score - base.score) / span) * 7, days: Math.round(span) }
}

/** How long `kills` takes at `perWeek`, in round words ("about 3 weeks"). Empty with no pace. */
export function etaText(kills, perWeek) {
  if (!(perWeek > 0) || !(kills > 0)) return ''
  const days = (kills / perWeek) * 7
  if (days < 1) return 'under a day'
  if (days < 1.5) return 'about a day'
  if (days < 14) return `about ${Math.round(days)} days`
  if (days < 60) return `about ${Math.round(days / 7)} weeks`
  if (days < 700) return `about ${Math.round(days / 30.4)} months`
  return `about ${Math.round(days / 365)} years`
}

const priceKey = (name) => String(name).toLowerCase()

/**
 * The goals as rows to show: the item, its kills (the hiscores' count, or the one typed in), how many since the goal was set, the odds, the price and the
 * picture. `prices` is the Grand Exchange's { "lower case name": [high, low, slug, icon] }; `activities` the player's hiscores scores; `hasPlayer` is false
 * when there is nobody whose kill counts to read, so a boss goal shows no count rather than a zero.
 */
export function itemGoalRows(goals, { activities = [], prices = {}, hasPlayer = true } = {}) {
  return (goals || [])
    .map((goal) => {
      const item = itemGoalById(goal.id)
      if (!item) return null
      const p = prices[priceKey(item.name)]
      const kills = item.activity && !hasPlayer ? null : killsFor(goal, item, activities)
      return {
        goal,
        item,
        unit: unitOf(item),
        got: !!goal.gotAt,
        kills,
        since: kills != null && item.activity && goal.startKc != null ? Math.max(0, kills - goal.startKc) : null,
        odds: item.kind === 'completion' ? null : oddsLine(item.rate, kills),
        price: p && p[0] != null && p[1] != null ? Math.round((p[0] + p[1]) / 2) : null,
        slug: p?.[2] || '',
        // The icon file name the picture is made from (the price book's when there is one).
        iconFile: p?.[3] || item.icon || '',
      }
    })
    .filter(Boolean)
}
