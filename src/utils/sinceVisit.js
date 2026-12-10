// "Since you were last here": what changed on the dashboard player's account since their last visit.
// The visit is remembered in this browser (just times, per player). A quick refresh does not start a new visit: the
// baseline only moves on once the player has been away for a while.
import { SKILL_NAMES, levelForSkill } from '@/utils/osrsSkills'

const KEY = 'tickgains-dash-visit-v1'
// Away for at least this long and the next open is a new visit; closer together than that is the same one.
export const NEW_VISIT_AFTER_MS = 6 * 3_600_000
// Not worth a strip: less than a day away.
export const MIN_AWAY_MS = 18 * 3_600_000

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const write = (v) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* storage unavailable: the strip simply does not appear */
  }
}

/**
 * Notes that `username` opened the dashboard at `now` and returns when the visit being compared against began
 * (epoch ms), or null on a first visit. Call once per page load.
 */
export function noteVisit(username, now = Date.now()) {
  const key = String(username || '').toLowerCase()
  if (!key) return null
  const all = read()
  const e = all[key]
  let since = null
  if (e && Number.isFinite(e.seen)) since = now - e.seen > NEW_VISIT_AFTER_MS ? e.seen : Number.isFinite(e.since) ? e.since : null
  all[key] = { since, seen: now }
  write(all)
  return since
}

/**
 * What changed since `since` (epoch ms): { since, xp, levels: [{ skill, level, gained }], records, achievements }, or null
 * when the player has been away less than a day or nothing happened.
 * `tracked` are the tracked snapshots oldest first, `latest` the newest stats, `records` and `timeline` come from the profile.
 */
export function sinceLastVisit({ since, tracked = [], latest = null, records = [], timeline = [], now = Date.now() } = {}) {
  if (!since || now - since < MIN_AWAY_MS || !latest) return null
  // Where the player stood at the last visit: the newest snapshot taken by then (else the oldest we have, if it is not after it).
  let base = null
  for (const s of tracked) {
    if (new Date(s.capturedAt).getTime() <= since) base = s
    else break
  }
  if (!base) return null
  const xp = Math.max((latest.overallXp ?? 0) - (base.overallXp ?? 0), 0)
  const levels = []
  for (const skill of SKILL_NAMES) {
    if (skill === 'Overall') continue
    const now_ = levelForSkill(latest, skill)
    const was = levelForSkill(base, skill)
    if (now_ > was) levels.push({ skill, level: now_, gained: now_ - was })
  }
  levels.sort((a, b) => b.gained - a.gained || b.level - a.level)
  const newRecords = (records || []).filter((r) => !r.locked && r.end && new Date(r.end).getTime() > since).length
  const achievements = (timeline || []).filter((t) => t.occurredAt && new Date(t.occurredAt).getTime() > since).length
  if (xp <= 0 && !levels.length && !newRecords && !achievements) return null
  return { since, xp, levels, records: newRecords, achievements }
}
