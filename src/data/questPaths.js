// Where each quest's page lives (/quests/dragon-slayer-ii). Kept apart from data/questPages.js, which pulls in the training methods, so anything that
// only needs a link to a quest's page (the quest tracker) does not load them.
import { ALL_QUESTS } from '@/data/quests'

export const QUESTS_PATH = '/quests'
/** Quest pages that share a first path segment with the hubs, so no quest may take one of these as its address. */
const RESERVED = new Set(['all', 'xp', 'route'])

/** The address segment of a quest: its id without apostrophes ("eagles'-peak" -> "eagles-peak"). */
export const questUrlSlug = (q) => q.id.replace(/'/g, '')
/** Quests with a page of their own: every one the Wiki gave a details box for. */
export const pageQuests = () => ALL_QUESTS.filter((q) => !q.incomplete && !RESERVED.has(questUrlSlug(q)))
const BY_URL = new Map(pageQuests().map((q) => [questUrlSlug(q), q]))
export const hasQuestPage = (q) => !!q && BY_URL.get(questUrlSlug(q)) === q
export const questPagePath = (q) => `${QUESTS_PATH}/${questUrlSlug(q)}`
const XP_SKILLS = new Set(pageQuests().flatMap((q) => Object.keys(q.rewards || {})))
/** The page of the quests that give XP in a skill (/quests/xp/mining) when there is one; `slug` is the skill's address segment (the same as its calculator's). */
export const questXpPath = (skill, slug) => (XP_SKILLS.has(skill) && slug ? `${QUESTS_PATH}/xp/${slug}` : null)
/** The quest at /quests/<segment>, or null. */
export const questForSegment = (segment) => BY_URL.get(String(segment || '').toLowerCase()) || null
