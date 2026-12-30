import { describe, expect, it } from 'vitest'
import { ALL_QUESTS } from '@/data/quests'
import { allQuestPages, digitName, allQuestContent, questSkillHubs, questXpIndex, questListPage, questPage, WORTH_LEVELS } from '@/data/questPages'
import { questForSegment, questPagePath, hasQuestPage } from '@/data/questPaths'
import { KNOWN_ROUTES, isKnownRoute } from '../../server/src/utils/knownRoutes.js'

const pages = allQuestPages()
const byName = (name) => pages.find((p) => p.name === name)

describe('quest pages', () => {
  it('has a page for every quest the Wiki described, each at its own address', () => {
    expect(pages.length).toBeGreaterThan(200)
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length)
    for (const p of pages) {
      expect(p.path).toMatch(/^\/quests\/[a-z0-9-]+$/)
      expect(['all', 'xp', 'route']).not.toContain(p.slug)
      expect(questForSegment(p.slug)?.name).toBe(p.name)
    }
    expect(ALL_QUESTS.filter((q) => q.incomplete).every((q) => !hasQuestPage(q))).toBe(true)
  })

  it('names a numbered quest the way it is searched, as well as the way it is written', () => {
    expect(digitName('Rag and Bone Man III')).toBe('Rag and Bone Man 3')
    expect(digitName('Desert Treasure II')).toBe('Desert Treasure 2')
    expect(digitName('A New Leaf')).toBe('')
    const rab = pages.find((p) => p.name === 'Rag and Bone Man III')
    expect(rab.title).toMatch(/^OSRS Rag and Bone Man 3 \(III\)/)
    expect(rab.description).toContain('Rag and Bone Man 3')
    expect(rab.description).toMatch(/^Rag and Bone Man III .*OSRS quest.*about /)
  })

  it('writes a title and description a search result can show', () => {
    for (const p of pages) {
      expect(p.title.endsWith('| TickGains')).toBe(true)
      expect(p.title.length).toBeLessThanOrEqual(80)
      expect(p.description.length).toBeGreaterThan(40)
      expect(p.description.length).toBeLessThanOrEqual(158)
      expect(p.lead).not.toMatch(/undefined|NaN|\[object/)
      expect(p.faq.every((f) => f.q && f.a && !/undefined|NaN/.test(f.a))).toBe(true)
    }
  })

  it('lists what a quest needs, the quests before it in order, and what the whole chain asks for', () => {
    const p = byName('Dragon Slayer II')
    expect(p.own.find((r) => r.skill === 'Magic').level).toBe(75)
    expect(p.before.map((b) => b.name)).toContain("Legends' Quest")
    // Every quest comes after the quests it needs.
    const order = p.before.map((b) => b.name)
    expect(order.indexOf('Dragon Slayer I')).toBeGreaterThan(order.indexOf("Merlin's Crystal"))
    expect(p.chain.count).toBe(p.before.length + 1)
    expect(p.chain.minutes).toBeGreaterThan(p.minutes)
    expect(p.chain.levels[0].level).toBeGreaterThanOrEqual(p.chain.levels[1].level)
    expect(p.faq[0].a).toContain('75 Magic')
  })

  it('links only to pages that exist', () => {
    const paths = new Set(pages.map((p) => p.path))
    for (const p of pages) {
      for (const b of [...p.before, ...p.opens.quests, ...p.related.quests]) expect(!b.path || paths.has(b.path)).toBe(true)
      for (const m of p.opens.methods) expect(m.path).toMatch(/^\/methods\/[a-z0-9-]+\/[a-z0-9-]+$/)
    }
  })

  it('says what the XP is worth in training time, only from the level the quest allows', () => {
    const ds2 = byName('Dragon Slayer II')
    const mining = ds2.worth.find((w) => w.skill === 'Mining')
    // It asks for 68 Mining, so the level 30 and 60 columns are empty and level 80 has a time.
    expect(mining.cells.slice(0, 2)).toEqual([null, null])
    expect(mining.cells[2].hours).toBeGreaterThan(0)
    expect(mining.cells[2].toLevel).toBeGreaterThanOrEqual(80)
    const cooking = byName("Cook's Assistant").worth[0]
    expect(cooking.cells).toHaveLength(WORTH_LEVELS.length)
    expect(cooking.cells.every((c) => c && c.hours > 0)).toBe(true)
  })

  it('shows what a quest opens: quests that need it and methods that ask for it', () => {
    expect(byName('Bone Voyage').opens.quests.map((q) => q.name)).toContain('Dragon Slayer II')
    const crest = byName('Family Crest').opens
    // Gauntlets come from the quest, so the methods that need them are named with the unlock they go through.
    expect(crest.methods.some((m) => m.via === 'Goldsmith gauntlets')).toBe(true)
    expect(crest.things).toContain('Goldsmith gauntlets')
    expect(new Set(crest.methods.map((m) => m.path)).size).toBe(crest.methods.length)
  })

  it('words a quest with nothing to need or give without gaps', () => {
    const p = byName("Cook's Assistant")
    expect(p.lead).toContain('no skill levels')
    expect(p.faq.find((f) => f.q.includes('requirements')).a).toContain('no skill')
    expect(p.lead).toMatch(/^Cook's Assistant is a novice free-to-play quest/)
    expect(byName('Family Crest').lead).toMatch(/is an experienced members quest/)
  })
})

describe("the Wiki's words on a quest page", () => {
  it('brings the description, where it starts, the items to bring and what else to know', () => {
    const cook = byName("Cook's Assistant")
    expect(cook.story.length).toBeGreaterThan(0)
    expect(cook.start).toContain('Lumbridge')
    expect(cook.items.map((i) => i.t)).toContain('Bucket of milk')
    const ds2 = byName('Dragon Slayer II')
    expect(ds2.items.map((i) => i.t)).toContain('A pickaxe')
    expect(ds2.recommended.length).toBeGreaterThan(3)
    expect(ds2.other.join(' ')).toContain('Barbarian Training')
    expect(byName('Dragon Slayer I').other.join(' ')).toMatch(/level 83/)
    expect(cook.faq.find((f) => f.q.includes('items')).a).toContain('Bucket of milk')
  })

  it('has a description for every quest and no wiki markup left in any of it', () => {
    for (const p of pages) {
      expect(p.story.length, p.name).toBeGreaterThan(0)
      const text = [p.start, ...p.story, ...p.items.map((i) => i.t), ...p.recommended.map((i) => i.t), ...p.kills.map((i) => i.t), ...p.other].join('\n')
      expect(text, p.name).not.toMatch(/\{\{|\}\}|\[\[|\]\]|<\/?\w|&[a-z]+;/)
    }
  })

  it('keeps a note about XP choices with the rewards, not the requirements', () => {
    const mm = byName('Monkey Madness I')
    expect(mm.rewardNote).toContain('35,000')
    expect(mm.note).toBe('')
    expect(byName('While Guthix Sleeps').note).toContain('Warriors')
  })
})

describe('quest hubs', () => {
  const hubs = questSkillHubs()
  it('has one per skill quests give XP in, biggest reward first', () => {
    const mining = hubs.find((h) => h.skill === 'Mining')
    expect(mining.path).toBe('/quests/xp/mining')
    expect(mining.rows.length).toBeGreaterThan(5)
    for (let i = 1; i < mining.rows.length; i++) expect(mining.rows[i - 1].xp).toBeGreaterThanOrEqual(mining.rows[i].xp)
    expect(mining.total).toBe(mining.rows.reduce((s, r) => s + r.xp, 0))
    expect(mining.description.length).toBeLessThanOrEqual(158)
    expect(new Set(hubs.map((h) => h.slug)).size).toBe(hubs.length)
  })

  it('lists the lamp quests, and every quest by difficulty', () => {
    const index = questXpIndex()
    expect(index.skills).toHaveLength(hubs.length)
    expect(index.lamps.map((l) => l.name)).toContain('A Kingdom Divided')
    expect(index.lamps.find((l) => l.name === 'Dragon Slayer II').lamps).toContain('25,000 XP four times')
    const list = questListPage()
    const names = list.groups.flatMap((g) => g.rows.map((r) => r.name))
    expect(names).toHaveLength(pages.length)
    expect(new Set(names).size).toBe(names.length)
    expect(list.groups[0].difficulty).toBe('Novice')
  })

  it('is written whole for the server', () => {
    const all = allQuestContent()
    expect(Object.keys(all).sort()).toEqual(['checked', 'hubs', 'index', 'list', 'pages'])
    expect(JSON.parse(JSON.stringify(all)).pages).toHaveLength(pages.length)
  })
})

describe('quest addresses', () => {
  it('are all known to the server, so none is a 404', () => {
    expect(KNOWN_ROUTES).toEqual(expect.arrayContaining(['/quests/all', '/quests/xp/:skill?', '/quests/:slug']))
    for (const p of [pages[0].path, '/quests/all', '/quests/xp', '/quests/xp/mining']) expect(isKnownRoute(p)).toBe(true)
    expect(questPagePath(ALL_QUESTS.find((q) => q.id === "eagles'-peak"))).toBe("/quests/eagles-peak")
    expect(questForSegment('eagles-peak').name).toBe("Eagles' Peak")
    expect(questPage(questForSegment('eagles-peak')).path).toBe('/quests/eagles-peak')
  })
})
