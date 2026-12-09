// The skill guides. A new skill is one more data file here, shaped like farming.js and agility.js:
// { skill, slug, title, lead, spots: [{ id, name, region, x, y, ... }], also: [], routes: [], tips: [] }.
import { FARMING_GUIDE } from '@/data/guides/farming'
import { AGILITY_GUIDE } from '@/data/guides/agility'
import { MINING_GUIDE } from '@/data/guides/mining'
import { WOODCUTTING_GUIDE } from '@/data/guides/woodcutting'
import { FISHING_GUIDE } from '@/data/guides/fishing'
import { HUNTER_GUIDE } from '@/data/guides/hunter'
import { THIEVING_GUIDE } from '@/data/guides/thieving'
import { RUNECRAFT_GUIDE } from '@/data/guides/runecraft'

export const GUIDES = [FARMING_GUIDE, AGILITY_GUIDE, MINING_GUIDE, WOODCUTTING_GUIDE, FISHING_GUIDE, HUNTER_GUIDE, THIEVING_GUIDE, RUNECRAFT_GUIDE]

export const guideBySlug = (slug) => GUIDES.find((g) => g.slug === String(slug || '').toLowerCase()) || null
export const guidePath = (guide) => `/guides/${guide.slug}`
