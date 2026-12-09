// The skill guides as plain text for crawlers: the server bakes these into the HTML it sends (see vite.config.js, which writes them next to the
// bundle at build time). The same guide data the page draws from, so the two never differ. Prices are not loaded at build time, so only levels,
// requirements and the catalog's saved XP rates are written.
import { GUIDES, guidePath } from '@/data/guides'
import { FARM_PATCHES } from '@/data/farmingRuns'
import { getMethod } from '@/data/trainingMethods'
import { formatNum } from '@/utils/planner'

const KIND = Object.fromEntries(FARM_PATCHES.map((p) => [p.id, p.short.toLowerCase()]))

function spotText(guide, spot) {
  const bits = []
  if (spot.patches) bits.push(Object.entries(spot.patches).map(([k, n]) => `${n > 1 ? `${n} ` : ''}${KIND[k] || k}`).join(', '))
  const ways = (spot.methodIds || []).map((id) => getMethod(id)).filter(Boolean)
  for (const m of ways) bits.push(`${m.name}: levels ${m.minLevel}${m.maxLevel == null ? '+' : ` to ${m.maxLevel}`}, about ${formatNum(Math.round(m.xpPerHour))} XP an hour`)
  const needs = [spot.requirements, ...ways.map((m) => m.requirements)].filter(Boolean)
  return {
    name: spot.name,
    region: spot.region,
    summary: bits.join('; '),
    needs: [...new Set(needs)].join('; '),
    reach: spot.reach || [],
    note: spot.note || '',
  }
}

/** One page object per guide. */
export function allGuidePages() {
  return GUIDES.map((g) => ({
    path: guidePath(g),
    slug: g.slug,
    skill: g.skill,
    title: g.seoTitle,
    description: g.seoDescription,
    h1: `OSRS ${g.skill} map`,
    lead: g.lead,
    spots: g.spots.map((s) => spotText(g, s)),
    also: g.also.map((s) => spotText(g, s)),
    routes: g.routes.map((r) => ({ name: r.name, blurb: r.blurb, stops: r.stops.map((id) => g.spots.find((s) => s.id === id)?.name).filter(Boolean) })),
  }))
}
