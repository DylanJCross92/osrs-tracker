import { diaryId, DIARY_TIERS } from '@/data/diaryIds'
import { questId } from '@/utils/questSlug'
import { characterKey } from '@/utils/requirements'

// Turns what the RuneLite plugin sent for a character into the quest and diary answers the tracker and planner already use.

// RuneLite counts each part of Recipe for Disaster as a quest of its own; the site tracks the one quest.
const SUB_QUEST = /^Recipe for Disaster - /

/** { requirementId: 'have' | 'missing' } for one synced character. Quests and diaries the plugin said nothing about are left out, so their answers stay. */
export function answersFrom(character) {
  const out = {}
  for (const [name, state] of Object.entries(character.quests || {})) {
    if (SUB_QUEST.test(name)) continue
    out[questId(name)] = state === 'finished' ? 'have' : 'missing'
  }
  for (const [region, tiers] of Object.entries(character.diaries || {})) {
    DIARY_TIERS.forEach((tier, i) => {
      if (typeof tiers[i] === 'boolean') out[diaryId(region, tier.key)] = tiers[i] ? 'have' : 'missing'
    })
  }
  return out
}

/**
 * The synced characters with something this browser has not applied yet, oldest first. `applied` is { characterKey: changedAt }.
 * A sync is applied once: what the player ticks by hand afterwards stands until the game reports something new.
 */
export function unapplied(characters, applied = {}) {
  return characters
    .map((c) => ({ ...c, key: characterKey(c.name) }))
    .filter((c) => c.key && !(applied[c.key] >= c.changedAt))
    .sort((a, b) => a.changedAt.localeCompare(b.changedAt))
}

/** "Just now", "11 min ago", "3 hours ago", "Dec 14". */
export function syncedAgo(iso, now = Date.now()) {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** The date and time of a sync, on the viewer's own clock: "Dec 16, 12:16 PM". */
export function syncedExact(iso) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** One line of sync history, in words: [{ kind, label, text }]. */
export function historyLines(entry) {
  if (entry.first) {
    const f = entry.first
    const parts = [count(f.quests || 0, 'finished quest', 'finished quests'), count(f.diaries || 0, 'diary tier', 'diary tiers')]
    if (Number.isInteger(f.questPoints)) parts.push(count(f.questPoints, 'quest point', 'quest points'))
    return [{ kind: 'first', label: 'First sync', text: parts.join(', ') }]
  }
  if (entry.timer) return [{ kind: 'timer', label: 'Timer started', text: entry.timer }]
  if (entry.xp !== undefined) return [{ kind: 'stats', label: 'Stats updated', text: entry.xp > 0 ? `+${entry.xp.toLocaleString('en-US')} XP, fetched when you logged out` : 'Fetched when you logged out' }]
  if (entry.same) return [{ kind: 'same', label: 'No changes', text: entry.same === 1 ? 'Checked in, everything was already up to date' : `Checked in ${entry.same} times, everything was already up to date` }]
  const lines = []
  if (entry.finished?.length) lines.push({ kind: 'finished', label: entry.finished.length === 1 ? 'Quest finished' : `${entry.finished.length} quests finished`, text: entry.finished.join(', ') })
  if (entry.diaries?.length) lines.push({ kind: 'diary', label: entry.diaries.length === 1 ? 'Diary finished' : `${entry.diaries.length} diaries finished`, text: entry.diaries.join(', ') })
  if (entry.started?.length) lines.push({ kind: 'started', label: entry.started.length === 1 ? 'Quest started' : `${entry.started.length} quests started`, text: entry.started.join(', ') })
  if (entry.questPoints) lines.push({ kind: 'points', label: 'Quest points', text: `${entry.questPoints[0]} → ${entry.questPoints[1]}` })
  if (entry.renamed) lines.push({ kind: 'name', label: 'Name changed', text: `${entry.renamed[0]} → ${entry.renamed[1]}` })
  return lines.length ? lines : [{ kind: 'same', label: 'Synced', text: 'Updated from the game' }]
}

// The game treats spaces, underscores and hyphens in a name as the same character, and ignores capitals.
const sameName = (name) => String(name || '').toLowerCase().replace(/[\u00a0_-]/g, ' ').trim()

/** The synced character that is this player, or null. */
export function characterFor(characters, name) {
  return (characters || []).find((c) => sameName(c.name) === sameName(name)) || null
}
