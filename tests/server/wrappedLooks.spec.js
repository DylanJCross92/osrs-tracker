import { describe, it, expect } from 'vitest'
import { SLIDE_LOOKS, TITLE_LOOKS, BACKDROP_ART, capeArt, lookFor, titleArt, titleNumber } from '../../server/src/utils/wrappedLooks.js'
import { capeFile, themeColours } from '../../server/src/utils/themeColours.js'
import { storedImage } from '../../server/src/services/imageStore.service.js'
import * as server from '../../server/src/utils/wrappedLooks.js'
import * as site from '../../src/utils/wrappedLooks.js'
import { BOSS_ART } from '../../server/src/utils/wrappedBossArt.js'
import { wrappedActivities } from '../../server/src/utils/wrappedActivities.js'
import { SKILL_NAMES } from '../../src/utils/osrsSkills.js'
import { capeFile as siteCapeFile } from '../../src/utils/capeImage.js'

const data = (key, over = {}) => ({ persona: { key }, skills: [{ skill: 'Ranged' }], ninetyNines: [], ...over })

describe('wrapped picture looks', () => {
  it('has a real colour for every slide and every title', () => {
    for (const key of [...Object.values(SLIDE_LOOKS), ...Object.values(TITLE_LOOKS)]) expect(themeColours({ key }), key).toBeTruthy()
  })

  it('leaves the start slide in the usual gold and colours the title slide by the title', () => {
    expect(lookFor('summary', 'maxer')).toBe('')
    expect(lookFor('persona', 'maxer')).toBe(TITLE_LOOKS.maxer)
    expect(lookFor('xp', 'maxer')).toBe(SLIDE_LOOKS.xp)
  })

  it('numbers the titles in the set', () => {
    expect(Object.keys(TITLE_LOOKS)).toHaveLength(8)
    expect(titleNumber('completionist')).toBe(1)
    expect(titleNumber('adventurer')).toBe(8)
  })

  it('gives the Maxer the newest 99 cape and the Specialist the top skill cape', () => {
    const ninetyNines = [{ skill: 'Mining', day: '2026-11-02' }, { skill: 'Construction', day: '2026-12-01' }, { skill: 'Attack', day: '2026-03-09' }]
    expect(titleArt(data('maxer', { ninetyNines }), capeFile)).toBe('Construct._cape_detail.png')
    expect(titleArt(data('specialist'), capeFile)).toBe('Ranging_cape_detail.png')
    expect(titleArt(data('marathoner'), capeFile)).toBe('Boots_of_lightness_detail.png')
  })

  it('only names pictures the image store will serve', async () => {
    const files = [...Object.keys(TITLE_LOOKS).map((key) => titleArt(data(key, { ninetyNines: [{ skill: 'Agility' }] }), capeFile)), ...Object.values(BACKDROP_ART), capeArt(capeFile('Agility'))]
    for (const file of files) expect(file, file).toMatch(/^(?!\.)[\p{L}\p{N}_\-'().,+&!%]{1,110}\.png$/u)
    expect(await storedImage('art', '../secret.png')).toBeNull()
  })

  it('looks the same on screen as on the share pictures', () => {
    expect(site.SLIDE_LOOKS).toEqual(server.SLIDE_LOOKS)
    expect(Object.entries(site.TITLE_LOOKS)).toEqual(Object.entries(server.TITLE_LOOKS))
    expect(site.BACKDROP_ART).toEqual(server.BACKDROP_ART)
    for (const key of Object.keys(TITLE_LOOKS)) {
      const year = data(key, { ninetyNines: [{ skill: 'Construction', day: '2026-12-01' }] })
      expect(site.titleArt(year, siteCapeFile), key).toBe(titleArt(year, capeFile))
    }
  })

  it('puts a worn theme on every slide in place of the slide colour', () => {
    expect(site.stageStyle('summary', 'maxer')).toEqual({})
    expect(site.stageStyle('xp', 'maxer')['--gold']).toBe(themeColours({ key: SLIDE_LOOKS.xp }).gold)
    expect(site.stageStyle('xp', 'maxer', 'skill99:Agility')['--gold']).toBe(themeColours({ key: 'skill99:Agility' }).gold)
    expect(site.stageStyle('summary', 'maxer', 'plum')['--wr-glow']).toBe(themeColours({ key: 'plum' }).glow)
  })

  it('has a big item for every skill, the same on screen and on the pictures', () => {
    for (const skill of SKILL_NAMES.filter((s) => s !== 'Overall')) {
      expect(server.skillArt(skill), skill).toBeTruthy()
      expect(site.skillArt(skill), skill).toBe(server.skillArt(skill))
    }
    expect(server.skillArt('Overall')).toBe('')
    expect([server.CLUE_ART, server.LAMP_ART]).toEqual([site.CLUE_ART, site.LAMP_ART])
    for (const days of [1, 7, 30, 200]) expect(site.fireFor(days)).toBe(server.fireFor(days))
  })

  it('only names boss and skill pictures the image store will serve', () => {
    const files = [...Object.values(BOSS_ART), ...server.SKILLS_WITH_ART.map(server.skillArt)]
    for (const file of files) expect(file, file).toMatch(/^(?!\.)[\p{L}\p{N}_\-'().,+&!%]{1,110}\.png$/u)
  })

  it('puts the most killed boss on the boss slide', () => {
    const reading = (zulrah, day) => ({ capturedAt: `${day}T12:00:00Z`, activities: { Zulrah: [zulrah, 900], Vorkath: [300, 500] } })
    const all = wrappedActivities({ base: reading(100, '2026-12-01'), latest: reading(160, '2026-12-10'), fromStart: false })
    expect(all.bosses.art).toBe(BOSS_ART.Vorkath)
    // A year told as its own puts the one hunted most that year on the slide.
    expect(wrappedActivities({ base: reading(100, '2025-12-01'), latest: reading(160, '2026-12-10'), fromStart: true }).bosses.art).toBe(BOSS_ART.Zulrah)
  })

  it('shows the All-Rounder the items of their own skills, not one stand-in', () => {
    const year = data('allrounder', { skills: ['Mining', 'Herblore', 'Sailing', 'Cooking', 'Magic', 'Attack'].map((skill) => ({ skill })) })
    expect(server.titleCluster(year)).toEqual(['Mining', 'Herblore', 'Sailing', 'Cooking', 'Magic'].map(server.skillArt))
    expect(site.titleCluster(year)).toEqual(server.titleCluster(year))
    expect(titleArt(year, capeFile)).toBe('Dragon_pickaxe_detail.png')
    expect(server.titleCluster(data('marathoner'))).toEqual([])
  })
})
