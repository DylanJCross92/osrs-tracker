import { formatXp } from '@/utils/osrsSkills'

/** Yesterday's top fires as a message to paste into Discord or anywhere else. */
export function campfireRecap({ fires }, link) {
  const lines = fires.map((f, i) => `${i + 1}. ${f.skill}: ${formatXp(f.xp)} XP${f.keeper ? `, kept by ${f.keeper.displayName} (+${formatXp(f.keeper.gain)})` : ''}`)
  return ['🔥 Yesterday at the TickGains campfires', ...lines, link].join('\n')
}
