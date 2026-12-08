import { computed, shallowRef } from 'vue'
import { playersApi } from '@/api/players'

const PERIODS = ['h24', 'day', 'week', 'month']

/** The players with the skills fetched so far added to them, as `skillLevels` and `skillGains`. */
export function withSkills(players, slices) {
  const fetched = Object.values(slices)
  if (!fetched.length) return players
  return players.map((p) => {
    const skillLevels = { ...p.skillLevels }
    const skillGains = Object.fromEntries(PERIODS.map((k) => [k, { ...p.skillGains?.[k] }]))
    for (const { skill, players: rows } of fetched) {
      const row = rows[p.id]
      if (!row) continue
      const [level, xp, ...gained] = row
      skillLevels[skill] = { level, xp }
      PERIODS.forEach((k, i) => gained[i] && (skillGains[k][skill] = gained[i]))
    }
    return { ...p, skillLevels, skillGains }
  })
}

/**
 * Discover's players arrive without per-skill figures (they are most of the weight), so a skill's are fetched when it is looked at.
 * `data` is the page's payload ({ players }). A payload that already carries them (the Hardcore Worlds board) needs nothing more.
 * Returns { players, ready(skill), need(skill), refresh(skills), seed(slice) }.
 */
export function useDiscoverSkills(data) {
  const slices = shallowRef({})
  const asking = new Set()
  const complete = computed(() => Boolean(data.value.players?.[0]?.skillLevels))
  const players = computed(() => (complete.value ? data.value.players : withSkills(data.value.players || [], slices.value)))
  const ready = (skill) => skill === 'Overall' || complete.value || !data.value.players?.length || Boolean(slices.value[skill])

  async function fetchSkill(skill) {
    if (asking.has(skill)) return
    asking.add(skill)
    try {
      const slice = await playersApi.discoverSkill(skill)
      slices.value = { ...slices.value, [skill]: slice }
    } catch {
      /* asked again at the next need or refresh */
    } finally {
      asking.delete(skill)
    }
  }
  const wanted = (skill) => skill && skill !== 'Overall' && !complete.value
  const need = (skill) => (wanted(skill) && !slices.value[skill] ? fetchSkill(skill) : Promise.resolve())
  /** Reads the skills on screen again, and lets go of the others so they are not shown out of date later. */
  function refresh(skills) {
    const keep = [...new Set(skills.filter(wanted))]
    slices.value = Object.fromEntries(keep.filter((s) => slices.value[s]).map((s) => [s, slices.value[s]]))
    return Promise.all(keep.map(fetchSkill))
  }
  /** Takes a skill's figures that came along with the page's payload, so they need no request of their own. */
  function seed(slice) {
    if (slice?.skill && slice.players && !slices.value[slice.skill]) slices.value = { ...slices.value, [slice.skill]: slice }
  }
  return { players, ready, need, refresh, seed }
}
