// Helping with what is typed into the planner's search box: things to try, and "did you mean" for a word that is nearly one the box knows.
// Pure, so it is easy to test.
import { ITEM_GOALS } from '@/data/itemGoals'
import { QUEST_LIST } from '@/data/questList'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { nameKey, parseCommand } from '@/utils/searchCommands'
import { intentWords, searchIntent } from '@/utils/searchIntent'
import { parseTypedGoals, skillWords, skillsFor } from '@/utils/typedGoals'

/** Lines that work in the box, to show as things to try. Every one is read by one of its parsers (a test keeps it so). */
export const EXAMPLES = ['93 ranged', '99 mining, 80 slayer', 'make 50m', 'afk training']

const COMMAND_WORDS = [
  'ironman', 'hardcore', 'ultimate', 'group', 'members', 'skiller', 'zerker', 'berserker', 'afford', 'total', 'combat', 'level', 'hours', 'weeks', 'month', 'months',
  'quest', 'quests', 'cape', 'daily', 'training', 'making', 'money', 'items', 'drops', 'easy', 'hardest', 'easiest', 'short', 'long',
]

let vocab = null
function words() {
  if (vocab) return vocab
  const set = new Set([...skillWords(), ...intentWords(), ...COMMAND_WORDS])
  for (const text of [...QUEST_LIST.map((q) => q.name), ...ITEM_GOALS.filter((i) => !i.variantOf).map((i) => i.name), ...TRAINING_METHODS.map((m) => m.name)]) {
    for (const w of nameKey(text).split(' ')) if (w.length >= 4 && !/^\d/.test(w)) set.add(w)
  }
  vocab = set
  return set
}

/** Edits between two words (a swap of two letters counts as one). */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

/** The known word a mistyped one is nearest to, when one is clearly nearest; otherwise ''. */
function nearest(word) {
  const allowed = word.length <= 6 ? 1 : 2
  let best = []
  let bestAt = Infinity
  for (const w of words()) {
    if (Math.abs(w.length - word.length) > allowed || w[0] !== word[0]) continue
    const at = distance(word, w)
    if (at > allowed) continue
    if (at < bestAt) {
      best = [w]
      bestAt = at
    } else if (at === bestAt) best.push(w)
  }
  if (best.length === 1) return best[0]
  // Several as near: fine when they all name the same skill ("range" and "ranged"), and then the longest is used.
  const skill = (w) => skillsFor(w)?.join()
  if (best.length > 1 && skill(best[0]) && best.every((w) => skill(w) === skill(best[0]))) return best.sort((x, y) => y.length - x.length)[0]
  return ''
}

const quiet = (text) => {
  const found = nameKey(text).split(' ').filter(Boolean)
  if (!found.length) return false
  const names = [...QUEST_LIST.map((q) => nameKey(q.name)), ...ITEM_GOALS.filter((i) => !i.variantOf).map((i) => nameKey(i.name))]
  return names.some((n) => found.every((w) => n.includes(w)))
}

/**
 * The line with its mistyped words put right ("99 wodcutting" -> "99 woodcutting"), when that is something the box understands. '' when there is
 * nothing to suggest. `ctx` is what parseCommand takes.
 */
export function didYouMean(text, ctx = {}) {
  const line = String(text || '').toLowerCase()
  const known = words()
  let changed = false
  const fixed = line.replace(/[a-z']{4,}/g, (w) => {
    if (known.has(w)) return w
    const near = nearest(w)
    if (!near) return w
    changed = true
    return near
  })
  if (!changed) return ''
  const understood = !!(parseTypedGoals(fixed) || searchIntent(fixed) || parseCommand(fixed, ctx) || quiet(fixed))
  return understood ? fixed : ''
}
