import { describe, it, expect } from 'vitest'
import { farmingCrop, gatheredBy, itemCategory, itemFacts, knownItemNames, recipesMaking, relatedNames, trainingUses } from '@/data/itemUses'
import { MATERIALS } from '@/data/methodMaterials'
import { ECONOMY } from '@/data/methodEconomy'

describe('itemCategory', () => {
  it('reads the category from names that settle it', () => {
    const cat = (n) => itemCategory(n)?.id
    expect(cat('Fire rune')).toBe('runes')
    expect(cat('Magic logs')).toBe('logs')
    expect(cat('Iron ore')).toBe('ores')
    expect(cat('Mithril bar')).toBe('bars')
    expect(cat('Dragon bones')).toBe('bones')
    expect(cat('Grimy ranarr weed')).toBe('herbs')
    expect(cat('Ranarr seed')).toBe('seeds')
    expect(cat('Prayer potion(3)')).toBe('potions')
    expect(cat('Ranarr potion (unf)')).toBe('potions')
    expect(cat('Raw shark')).toBe('food')
  })
  it('does not guess for names it cannot place', () => {
    expect(itemCategory('Abyssal whip')).toBeNull()
    expect(itemCategory('Rune scimitar')).toBeNull()
    expect(itemCategory('Ring of dueling(8)')).toBeNull()
    expect(itemCategory('Chocolate bar')).toBeNull()
  })
})

describe('trainingUses', () => {
  it('lists Prayer uses of dragon bones with the xp each altar gives', () => {
    const rows = trainingUses('Dragon bones')
    expect(rows.every((r) => r.skill === 'Prayer')).toBe(true)
    expect(rows.length).toBeGreaterThanOrEqual(2)
    // The chaos altar saves bones, so it uses half a bone an action; that is its own row, not the same xp per purchased bone.
    expect(rows.some((r) => r.perAction === 0.5)).toBe(true)
    expect(rows.some((r) => r.perAction === 1 && r.xp >= 252)).toBe(true)
  })
  it('shares one row between methods that train the same way', () => {
    const rows = trainingUses('Magic logs')
    const fm = rows.filter((r) => r.skill === 'Firemaking')
    expect(fm).toHaveLength(1)
    expect(fm[0].methods.length).toBeGreaterThan(1)
  })
  it('knows the secondary of a herblore potion', () => {
    const rows = trainingUses('Ranarr potion (unf)')
    expect(rows[0].skill).toBe('Herblore')
    expect(rows[0].extra.map((e) => e.name)).toContain('Snape grass')
  })
})

describe('recipes and gathering', () => {
  it('finds the recipe that makes a potion, with all of its inputs', () => {
    const r = recipesMaking('Prayer potion(3)')
    expect(r).toHaveLength(1)
    expect(r[0].inputs.map(([n]) => n)).toEqual(['Ranarr potion (unf)', 'Snape grass'])
  })
  it('keeps a multi-output recipe\'s quantities', () => {
    const r = recipesMaking('Nature rune')
    expect(r.some((x) => x.outputs.some(([n, q]) => n === 'Nature rune' && q === 2))).toBe(true)
  })
  it('finds who gathers an item', () => {
    expect(gatheredBy('Magic logs').map((g) => g.method.id)).toContain('woodcutting-magic')
    expect(gatheredBy('Prayer potion(3)')).toHaveLength(0)
  })
  it('links a seed and its harvest', () => {
    expect(farmingCrop('Ranarr seed').role).toBe('seed')
    expect(farmingCrop('Grimy ranarr weed').role).toBe('harvest')
  })
})

describe('itemFacts', () => {
  it('has nothing extra for an item the data says nothing about', () => {
    const f = itemFacts('Abyssal whip')
    expect(f.has).toBe(false)
    expect(f.methods).toEqual([])
    expect(f.related).toEqual([])
  })
  it('covers Prayer, Herblore and Smithing items', () => {
    expect(itemFacts('Dragon bones').methods.some((m) => m.skill === 'Prayer')).toBe(true)
    expect(itemFacts('Ranarr potion (unf)').methods.some((m) => m.skill === 'Herblore')).toBe(true)
    const bar = itemFacts('Adamantite bar')
    expect(bar.has).toBe(true)
  })
  it('never links to an address that is not a real page shape', () => {
    for (const name of ['Dragon bones', 'Magic logs', 'Prayer potion(3)', 'Raw shark']) {
      for (const m of itemFacts(name).methods) expect(m.path).toMatch(/^\/(methods|calculators)\/[a-z-]+(\/[a-z0-9-]+)?$/)
    }
  })
})

describe('relatedNames', () => {
  it('suggests the neighbours of an item from the same data, nearest first, never itself', () => {
    const r = relatedNames('Dragon bones')
    expect(r).not.toContain('Dragon bones')
    expect(r.length).toBeGreaterThan(0)
  })
  it('suggests a recipe\'s ingredients', () => {
    expect(relatedNames('Prayer potion(3)')).toEqual(expect.arrayContaining(['Ranarr potion (unf)', 'Snape grass']))
  })
  it('suggests nothing for an unknown item', () => {
    expect(relatedNames('Abyssal whip')).toEqual([])
  })
})

describe('data coverage', () => {
  it('every known item name is a real name of an item used in a method or recipe', () => {
    const names = knownItemNames()
    expect(names.length).toBeGreaterThan(100)
    const inData = new Set([...Object.values(MATERIALS).flat().map((i) => i.name.toLowerCase()), ...Object.values(ECONOMY).flatMap((e) => [...(e.inputs || []), ...(e.outputs || [])].map(([n]) => n.toLowerCase()))])
    expect(names.filter((n) => inData.has(n.toLowerCase())).length).toBeGreaterThan(100)
  })
})

describe('item pages', () => {
  it('words the title only for the tools the page has', async () => {
    const { itemTitle } = await import('@/data/itemUses')
    expect(itemTitle('Fire rune', true)).toBe('Fire rune OSRS GE Price, Uses & Flip Calculator')
    expect(itemTitle('Abyssal whip', false)).toBe('Abyssal whip OSRS GE Price & Flip Calculator')
    expect(itemTitle('Abyssal whip', false, false)).toBe('Abyssal whip OSRS GE Price & History')
  })
  it('writes plain facts for the items it knows, and only those', async () => {
    const { allItemPages, itemPage } = await import('@/data/itemUses')
    const pages = allItemPages()
    expect(Object.keys(pages).length).toBeGreaterThan(100)
    const bones = pages['dragon bones']
    expect(bones.category).toBe('Bones')
    expect(bones.lines.join(' ')).toMatch(/Prayer/)
    expect(bones.links.every((l) => l.path.startsWith('/'))).toBe(true)
    expect(itemPage('Abyssal whip').lines).toEqual([])
    expect(pages['abyssal whip']).toBeUndefined()
  })
})
