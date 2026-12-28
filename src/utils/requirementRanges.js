// What each join requirement's number can be, as [lowest, highest]. The server checks the same limits (server/src/utils/joinRequirements.js); a test
// keeps the two alike. The kinds in HAS_MAX can be given a highest as well as a lowest (level 3 skillers, 1 Defence pures).
export const RANGES = { total_level: [30, 2277], combat_level: [3, 126], skill_level: [1, 99], activity: [1, 100000] }
export const HAS_MAX = ['total_level', 'combat_level', 'skill_level']
export const ACCOUNT_OPTIONS = [
  { value: 'regular', label: 'A main (not an ironman)' },
  { value: 'ironman', label: 'Ironman' },
  { value: 'hardcore', label: 'Hardcore ironman' },
  { value: 'ultimate', label: 'Ultimate ironman' },
  { value: 'any_ironman', label: 'Any kind of ironman' },
]
// Starting points for the kinds of account clans ask for most.
export const QUICK_ADDS = [
  { label: 'Level 3 skiller', item: { kind: 'combat_level', target: '3', max: '3' } },
  { label: '1 Defence pure', item: { kind: 'skill_level', name: 'Defence', target: '', max: '1' } },
  { label: 'Ironman only', item: { kind: 'account_type', name: 'any_ironman', target: '', max: '' } },
  { label: 'Mains only', item: { kind: 'account_type', name: 'regular', target: '', max: '' } },
]
