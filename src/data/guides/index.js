// The skill guides. A new skill is one more data file here, shaped like farming.js and agility.js:
// { skill, slug, title, lead, spots: [{ id, name, region, x, y, ... }], also: [], routes: [], tips: [] }.
import { FARMING_GUIDE } from '@/data/guides/farming'
import { AGILITY_GUIDE } from '@/data/guides/agility'

export const GUIDES = [FARMING_GUIDE, AGILITY_GUIDE]

export const guideBySlug = (slug) => GUIDES.find((g) => g.slug === String(slug || '').toLowerCase()) || null
export const guidePath = (guide) => `/guides/${guide.slug}`
