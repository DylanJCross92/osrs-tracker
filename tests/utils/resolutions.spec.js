import { describe, expect, it } from 'vitest'
import { PRESETS, STRATEGIES, onePerSkill, scheduleResolutions, chanceText, itemOfResolution, itemResolutionId, resolutionItems, cardModel, deadlineDate, splitDeadline, withDeadline, timelineBar, describeResolution, goalFromInput, goalResolutionId, headline, mergeGoals, targetOfResolution, parseResolutionQuery, perWeekText, planResolutions, resolutionQuery, resolutionYear, verdict, yearSpan } from '@/utils/resolutions'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'

const at = (level) => Object.fromEntries(SKILL_NAMES.map((s) => [s, { xp: xpAtLevel(s === 'Hitpoints' ? Math.max(level, 10) : level) }]))
const DEC = new Date(2026, 11, 26)
const MAXED = Object.fromEntries(SKILL_NAMES.map((s) => [s, { xp: xpAtLevel(99) }]))

describe('the year', () => {
  it('is next year from November, this year before that', () => {
    expect(resolutionYear(new Date(2026, 10, 1))).toBe(2027)
    expect(resolutionYear(new Date(2026, 11, 26))).toBe(2027)
    expect(resolutionYear(new Date(2027, 0, 3))).toBe(2027)
    expect(resolutionYear(new Date(2027, 5, 1))).toBe(2027)
    expect(resolutionYear(new Date(2026, 9, 31))).toBe(2026)
  })
  it('counts from 1 January while it is still December, and from today once the year has begun', () => {
    const early = yearSpan(2027, DEC)
    expect(early.start).toEqual(new Date(2027, 0, 1))
    expect(Math.round(early.weeks)).toBe(52)
    const half = yearSpan(2027, new Date(2027, 6, 2))
    expect(half.start).toEqual(new Date(2027, 6, 2))
    expect(half.weeks).toBeGreaterThan(25)
    expect(half.weeks).toBeLessThan(27)
  })
})

describe('planResolutions', () => {
  it('says how long each resolution is and when it would be done at the chosen pace', () => {
    const r = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 10, now: DEC })
    const [item] = r.items
    expect(item.title).toBe('Every skill to 80')
    expect(item.hours).toBeGreaterThan(100)
    const weeks = item.hours / 10
    expect(item.finish.getTime()).toBeCloseTo(new Date(2027, 0, 1).getTime() + weeks * 7 * 86_400_000, -3)
  })
  it('names the hours a week needed when it does not fit, and rounds that up', () => {
    const r = planResolutions(['max-cape'], { skills: at(40), hoursPerWeek: 5, now: DEC })
    const [item] = r.items
    expect(item.fits).toBe(false)
    expect(item.perWeek).toBeGreaterThan(5)
    const v = verdict(item, 2027, 5)
    expect(v.tone).toBe('short')
    expect(v.detail).toMatch(/you would need \d+ h a week/)
  })
  it('fits when the pace is high enough', () => {
    const r = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 60, now: DEC })
    expect(r.items[0].fits).toBe(true)
    expect(verdict(r.items[0], 2027, 60).tone).toBe('fits')
  })
  it('calls a finished resolution done and leaves it out of the total', () => {
    const r = planResolutions(['max-cape', 'skill:Slayer'], { skills: MAXED, now: DEC })
    expect(r.items.every((i) => i.done)).toBe(true)
    expect(r.together.hours).toBe(0)
    expect(r.together.fits).toBe(true)
    expect(headline(r)).toMatch(/all done already/)
  })
  it('does not count a skill twice when two resolutions share it', () => {
    const both = planResolutions(['max-cape', 'combat-99'], { skills: at(60), now: DEC })
    const max = planResolutions(['max-cape'], { skills: at(60), now: DEC })
    expect(both.together.hours).toBeCloseTo(max.together.hours, 5)
    expect(both.together.hours).toBeLessThan(both.items[0].hours + both.items[1].hours)
  })
  it('adds the quest cape to the skills, since questing is separate time', () => {
    const skills = planResolutions(['all-80'], { skills: at(70), now: DEC })
    const quests = planResolutions(['quest-cape'], { skills: at(70), now: DEC })
    const both = planResolutions(['all-80', 'quest-cape'], { skills: at(70), now: DEC })
    expect(quests.items[0].hours).toBeGreaterThan(20)
    expect(both.together.hours).toBeCloseTo(skills.together.hours + quests.together.hours, 5)
  })
  it('takes finished quests off the quest cape', () => {
    const all = planResolutions(['quest-cape'], { doneQuests: [], now: DEC }).items[0].hours
    const some = planResolutions(['quest-cape'], { doneQuests: ['cooks-assistant', 'sheep-shearer'], now: DEC }).items[0].hours
    expect(some).toBeLessThan(all)
  })
  it('a skill resolution is 99 in that skill, and nothing when it is there already', () => {
    const r = planResolutions(['skill:Slayer'], { skills: at(80), now: DEC })
    expect(r.items[0].title).toBe('99 Slayer')
    expect(r.items[0].goals).toHaveLength(1)
    expect(r.items[0].goals[0].targetXp).toBe(xpAtLevel(99))
    expect(planResolutions(['skill:Slayer'], { skills: MAXED, now: DEC }).items[0].done).toBe(true)
  })
  it('ignores ids it does not know and repeats', () => {
    const r = planResolutions(['nonsense', 'all-80', 'all-80', 'skill:Bogus'], { skills: at(70), now: DEC })
    expect(r.items.map((i) => i.id)).toEqual(['all-80'])
  })
  it('keeps the pace inside what the page allows', () => {
    expect(planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 5000, now: DEC }).hoursPerWeek).toBe(168)
    expect(planResolutions(['all-80'], { skills: at(70), hoursPerWeek: -3, now: DEC }).hoursPerWeek).toBeGreaterThanOrEqual(1)
  })
  it('a player nobody knows starts from level 1', () => {
    const r = planResolutions(['all-80'], { skills: null, now: DEC })
    expect(r.items[0].hours).toBeGreaterThan(planResolutions(['all-80'], { skills: at(70), now: DEC }).items[0].hours)
  })
})

describe('what is said', () => {
  const mid = planResolutions(['all-80', 'skill:Slayer'], { skills: at(70), hoursPerWeek: 20, now: DEC })
  it('headline names the count and the date when it fits, the pace needed when it does not', () => {
    expect(headline(planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 60, now: DEC }))).toMatch(/^Every skill to 80 by \w+ 2027$/)
    expect(headline(planResolutions(['max-cape'], { skills: at(30), hoursPerWeek: 3, now: DEC }))).toMatch(/needs \d+ h a week to finish in 2027/)
    expect(headline({ items: [], year: 2027, together: {} })).toBe('My 2027 OSRS resolutions')
    expect(headline(planResolutions(['max-cape', 'quest-cape'], { skills: at(30), hoursPerWeek: 3, now: DEC }))).toMatch(/^2 resolutions need \d+ h a week to finish in 2027$/)
  })
  it('the card carries the name, the pace and a row for each resolution', () => {
    const c = cardModel(mid, { name: 'Zezima' })
    expect(c.title).toBe("Zezima's 2027 OSRS resolutions")
    expect(c.pace).toBe('20 h a week')
    expect(c.rows.map((r) => r.title)).toEqual(['Every skill to 80', '99 Slayer'])
    expect(c.together).toBeTruthy()
    expect(cardModel(mid).title).toBe('My 2027 OSRS resolutions')
    expect(cardModel(mid, { name: 'Zezima' })).toMatchObject({ year: 2027, owner: "Zezima's" })
    expect(cardModel(mid).owner).toBe('My')
    expect(c.rows.every((r) => r.bar === null || (r.bar.width > 0 && r.bar.left + r.bar.width <= 1.0001))).toBe(true)
  })
  it('one resolution has no together line', () => {
    expect(cardModel(planResolutions(['all-80'], { skills: at(70), now: DEC })).together).toBeNull()
  })
  it('words the hours a week a half hour at a time, rounded up', () => {
    expect(perWeekText(4.1)).toBe('4.5 h a week')
    expect(perWeekText(21.2)).toBe('22 h a week')
    expect(perWeekText(null)).toBe('')
  })
})

describe('the link', () => {
  it('round-trips a name, resolutions and pace', () => {
    const q = resolutionQuery({ name: 'Zezima', ids: ['max-cape', 'skill:Slayer'], hoursPerWeek: 15 })
    expect(q).toEqual({ u: 'Zezima', r: 'max-cape,s-slayer', h: '15' })
    expect(parseResolutionQuery(q)).toEqual({ name: 'Zezima', ids: ['max-cape', 'skill:Slayer'], hoursPerWeek: 15 })
  })
  it('leaves out the pace when it is the usual one, and everything when empty', () => {
    expect(resolutionQuery({ ids: ['quest-cape'], hoursPerWeek: 10 })).toEqual({ r: 'quest-cape' })
    expect(resolutionQuery({})).toEqual({})
  })
  it('ignores anything that is not ours', () => {
    const p = parseResolutionQuery({ u: '<script>alert(1)</script>', r: 'max-cape,evil,s-bogus,s-mining,max-cape', h: '9999' })
    expect(p).toEqual({ name: '', ids: ['max-cape', 'skill:Mining'], hoursPerWeek: 10 })
    expect(parseResolutionQuery({})).toEqual({ name: '', ids: [], hoursPerWeek: 10 })
  })
  it('every preset has a description', () => {
    for (const p of PRESETS) expect(describeResolution(p.id)?.title).toBe(p.title)
    expect(describeResolution('nope')).toBeNull()
  })
  it('mergeGoals keeps one goal per skill at the highest target', () => {
    const g = (skill, targetXp) => ({ skill, currentXp: 0, targetXp })
    expect(mergeGoals([[g('Mining', 100), g('Smithing', 50)], [g('Mining', 300)]]).map((x) => [x.skill, x.targetXp])).toEqual([['Mining', 300], ['Smithing', 50]])
  })
})

describe('your own goal', () => {
  it('a level becomes the XP to reach it, and 99 is the same resolution as "99 Slayer"', () => {
    expect(goalFromInput('Mining', 'level', '90')).toEqual({ id: `goal:Mining:${xpAtLevel(90)}` })
    expect(goalFromInput('Slayer', 'level', '99')).toEqual({ id: 'skill:Slayer' })
    expect(goalFromInput('Slayer', 'xp', '13,034,431')).toEqual({ id: 'skill:Slayer' })
  })
  it('an XP amount can be typed with commas or as 13m / 500k', () => {
    expect(goalFromInput('Mining', 'xp', '13m')).toEqual({ id: 'goal:Mining:13000000' })
    expect(goalFromInput('Mining', 'xp', '1,500,000')).toEqual({ id: 'goal:Mining:1500000' })
    expect(goalFromInput('Mining', 'xp', '500K')).toEqual({ id: 'goal:Mining:500000' })
    expect(goalFromInput('Mining', 'xp', '1.5m')).toEqual({ id: 'goal:Mining:1500000' })
  })
  it('says what is wrong with an amount that cannot be used', () => {
    expect(goalFromInput('Mining', 'level', '1').error).toMatch(/level from 2 to 126/)
    expect(goalFromInput('Mining', 'level', '127').error).toMatch(/level from 2 to 126/)
    expect(goalFromInput('Mining', 'level', 'abc').error).toBeTruthy()
    expect(goalFromInput('Mining', 'level', '90.5').error).toBeTruthy()
    expect(goalFromInput('Mining', 'xp', '300m').error).toMatch(/200,000,000/)
    expect(goalFromInput('Mining', 'xp', '').error).toBeTruthy()
    expect(goalFromInput('Nope', 'level', '90').error).toBe('Pick a skill.')
  })
  it('reads and names its own ids', () => {
    expect(targetOfResolution('goal:Mining:13000000')).toEqual({ skill: 'Mining', xp: 13000000 })
    expect(targetOfResolution('goal:Mining:5')).toBeNull()
    expect(targetOfResolution('goal:Mining:999999999')).toBeNull()
    expect(targetOfResolution('goal:Bogus:13000000')).toBeNull()
    expect(describeResolution(goalResolutionId('Mining', xpAtLevel(90))).title).toBe('90 Mining')
    expect(describeResolution('goal:Mining:13000000')).toMatchObject({ title: 'Mining to 13M XP', blurb: 'Your own goal', skill: 'Mining', own: true })
    expect(describeResolution('skill:Slayer')).toMatchObject({ title: '99 Slayer', own: false })
  })
  it('works out the hours to that XP from where the player is, and nothing once they are past it', () => {
    const r = planResolutions(['goal:Mining:13000000'], { skills: at(80), hoursPerWeek: 20, now: DEC })
    expect(r.items[0].hours).toBeGreaterThan(50)
    expect(r.items[0].goals[0].targetXp).toBe(13000000)
    const past = planResolutions(['goal:Mining:1000000'], { skills: at(80), now: DEC })
    expect(past.items[0].done).toBe(true)
  })
  it('a bigger target takes longer than a smaller one', () => {
    const small = planResolutions([goalResolutionId('Mining', xpAtLevel(85))], { skills: at(70), now: DEC }).items[0].hours
    const big = planResolutions([goalResolutionId('Mining', xpAtLevel(95))], { skills: at(70), now: DEC }).items[0].hours
    expect(big).toBeGreaterThan(small)
  })
  it('goes into the link and comes back out', () => {
    const q = resolutionQuery({ ids: ['skill:Slayer', 'goal:Mining:13000000'], hoursPerWeek: 10 })
    expect(q).toEqual({ r: 's-slayer,g-mining-13000000' })
    expect(parseResolutionQuery(q).ids).toEqual(['skill:Slayer', 'goal:Mining:13000000'])
    expect(parseResolutionQuery({ r: 'g-mining-5,g-bogus-13000000,g-mining-999999999' }).ids).toEqual([])
  })
})

describe('the year timeline', () => {
  it('a goal that fits is a bar from 1 January to its finish, inside the lane', () => {
    const r = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 60, now: DEC })
    const bar = timelineBar(r.items[0], r.span)
    expect(bar.left).toBe(0)
    expect(bar.over).toBe(false)
    expect(bar.width).toBeGreaterThan(0)
    expect(bar.width).toBeLessThanOrEqual(1)
  })
  it('a goal past the year stops at the edge and is marked over', () => {
    const r = planResolutions(['max-cape'], { skills: at(40), hoursPerWeek: 5, now: DEC })
    const bar = timelineBar(r.items[0], r.span)
    expect(bar).toMatchObject({ left: 0, width: 1, over: true })
  })
  it('a faster pace makes a shorter bar', () => {
    const slow = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 20, now: DEC })
    const fast = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 40, now: DEC })
    expect(timelineBar(fast.items[0], fast.span).width).toBeLessThan(timelineBar(slow.items[0], slow.span).width)
  })
  it('starts part way along once the year is under way, and a done goal has no bar', () => {
    const july = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 60, now: new Date(2027, 6, 2) })
    expect(timelineBar(july.items[0], july.span).left).toBeGreaterThan(0.45)
    expect(timelineBar(planResolutions(['max-cape'], { skills: MAXED, now: DEC }).items[0], yearSpan(2027, DEC))).toBeNull()
  })
})

describe('a date to hit a goal by', () => {
  const SLAYER = 'skill:Slayer@2027-06-01'
  it('reads and writes the date on an id, and ignores one that is not real', () => {
    expect(deadlineDate('2027-06-01')).toEqual(new Date(2027, 5, 1, 23, 59, 59))
    expect(deadlineDate('2027-02-30')).toBeNull()
    expect(deadlineDate('June 1')).toBeNull()
    expect(splitDeadline(SLAYER)).toEqual({ base: 'skill:Slayer', date: '2027-06-01' })
    expect(splitDeadline('skill:Slayer@nope')).toEqual({ base: 'skill:Slayer', date: '' })
    expect(withDeadline('skill:Slayer', '2027-06-01')).toBe(SLAYER)
    expect(withDeadline(SLAYER, '')).toBe('skill:Slayer')
    // only a goal in one skill can have a date
    expect(withDeadline('max-cape', '2027-06-01')).toBe('max-cape')
  })
  it('still knows what the goal is, and says the date in its blurb', () => {
    expect(targetOfResolution(SLAYER)).toEqual({ skill: 'Slayer', xp: xpAtLevel(99) })
    expect(describeResolution(SLAYER)).toMatchObject({ title: '99 Slayer', date: '2027-06-01' })
    expect(describeResolution(SLAYER).blurb).toBe('Slayer all the way up, by Jun 1')
    expect(describeResolution(`${goalResolutionId('Mining', xpAtLevel(90))}@2027-03-15`).blurb).toBe('Your own goal, by Mar 15')
  })
  it('judges the goal against its own date, and says the pace the date needs', () => {
    const fast = planResolutions([SLAYER], { skills: at(70), hoursPerWeek: 60, now: DEC })
    expect(fast.items[0].deadline).toEqual(new Date(2027, 5, 1, 23, 59, 59))
    expect(fast.items[0].fits).toBe(true)
    expect(verdict(fast.items[0], 2027, 60).detail).toMatch(/lands before your Jun 1, 2027 date/)
    const slow = planResolutions([SLAYER], { skills: at(70), hoursPerWeek: 5, now: DEC })
    // slow enough to finish this year but not by 1 June
    expect(slow.items[0].fits).toBe(false)
    const v = verdict(slow.items[0], 2027, 5)
    expect(v.tone).toBe('short')
    expect(v.detail).toMatch(/after your Jun 1, 2027 date. To hit it you would need \d+(\.5)? h a week/)
    expect(slow.items[0].perWeek).toBeGreaterThan(5)
  })
  it('a date that has passed counts as no date at all', () => {
    const r = planResolutions(['skill:Slayer@2020-01-01'], { skills: at(70), hoursPerWeek: 60, now: DEC })
    expect(r.items[0].deadline).toBeNull()
  })
  it('the goals together need the pace that gets each date met, doing the earliest first', () => {
    const ids = ['skill:Slayer@2027-03-01', 'skill:Mining@2027-12-01']
    const r = planResolutions(ids, { skills: at(70), hoursPerWeek: 60, now: DEC })
    expect(r.together.hasDates).toBe(true)
    expect(r.together.fits).toBe(true)
    const tight = planResolutions(ids, { skills: at(70), hoursPerWeek: 4, now: DEC })
    expect(tight.together.fits).toBe(false)
    // the first date alone needs slayer's hours over ~9 weeks, so the pace needed is at least that
    expect(tight.together.perWeek).toBeGreaterThanOrEqual(tight.items[0].perWeek - 1e-9)
    expect(headline(tight)).toMatch(/^2 resolutions need .* to hit your dates$/)
    expect(headline(planResolutions([SLAYER], { skills: at(70), hoursPerWeek: 1, now: DEC }))).toMatch(/^99 Slayer needs .* to hit Jun 1$/)
  })
  it('puts a flag on the year lane where the date falls', () => {
    const r = planResolutions([SLAYER], { skills: at(70), hoursPerWeek: 60, now: DEC })
    const bar = timelineBar(r.items[0], r.span)
    expect(bar.mark).toBeGreaterThan(0.4)
    expect(bar.mark).toBeLessThan(0.5)
    expect(timelineBar(planResolutions(['skill:Slayer'], { skills: at(70), hoursPerWeek: 60, now: DEC }).items[0], r.span).mark).toBeNull()
  })
  it('the card says when a goal lands after its date, and the date survives the link', () => {
    const r = planResolutions([SLAYER], { skills: at(70), hoursPerWeek: 5, now: DEC })
    expect(cardModel(r).rows[0].when).toMatch(/^By .* \(after Jun 1\)$/)
    const q = resolutionQuery({ ids: [SLAYER, `${goalResolutionId('Mining', 13000000)}@2027-03-15`, 'max-cape'] })
    expect(q.r).toBe('s-slayer.20270601,g-mining-13000000.20270315,max-cape')
    expect(parseResolutionQuery(q).ids).toEqual([SLAYER, 'goal:Mining:13000000@2027-03-15', 'max-cape'])
    // a date that is not real is dropped, the goal stays
    expect(parseResolutionQuery({ r: 's-slayer.20270230' }).ids).toEqual(['skill:Slayer'])
    expect(parseResolutionQuery({ r: 'max-cape.20270601' }).ids).toEqual([])
  })
})

describe('item goals as resolutions', () => {
  it('knows the items that can be one: drops with a rate, and the challenge capes', () => {
    const items = resolutionItems()
    expect(items.length).toBeGreaterThan(100)
    expect(items.every((i) => i.kind === 'completion' || i.rate > 1)).toBe(true)
    expect(items.find((i) => i.id === 'twisted-bow')).toBeTruthy()
    expect(items.find((i) => i.id === 'fire-cape')).toBeTruthy()
    // an item whose drop rate is not one number has no chance to give
    expect(itemOfResolution('item:osmumtens-fang')).toBeNull()
    expect(itemOfResolution('item:nonsense')).toBeNull()
    expect(itemOfResolution('item:twisted-bow')).toMatchObject({ perWeek: 10, explicit: false })
    expect(itemOfResolution(itemResolutionId('twisted-bow', 25))).toMatchObject({ perWeek: 25, explicit: true })
    expect(itemOfResolution('item:twisted-bow:9999').perWeek).toBe(1000)
    expect(itemOfResolution('item:twisted-bow:99999')).toBeNull()
  })
  it('describes an item with its rate per raid, kill or whatever it is rolled for', () => {
    expect(describeResolution('item:twisted-bow')).toMatchObject({ title: 'Twisted bow', blurb: 'about 1 in 870 per raid', kind: 'item' })
    expect(describeResolution('item:abyssal-whip').blurb).toBe('1 in 512 per kill')
    expect(describeResolution('item:fletching-knife').blurb).toBe('1 in 333 per offering')
    expect(describeResolution('item:scythe-of-vitur').title).toBe('Scythe of vitur')
    expect(describeResolution('item:infernal-cape').blurb).toBe('Endgame challenge')
  })
  it('gives the chance of having a drop by the end of the year at the kills a week', () => {
    const r = planResolutions(['item:abyssal-whip:10'], { skills: at(70), now: DEC })
    const it = r.items[0]
    // about 52 weeks at 10 a week is ~520 kills of a 1 in 512 drop: 1 - (511/512)^520
    expect(it.kills).toBe(Math.round(10 * r.span.weeks))
    expect(it.chance).toBeCloseTo(1 - Math.pow(511 / 512, 10 * r.span.weeks), 6)
    expect(it.chance).toBeGreaterThan(0.6)
    expect(it.fits).toBe(true)
    const few = planResolutions(['item:abyssal-whip:2'], { skills: at(70), now: DEC }).items[0]
    expect(few.chance).toBeLessThan(0.25)
    expect(few.fits).toBe(false)
    expect(verdict(few, 2027, 10).tone).toBe('short')
    expect(verdict(it, 2027, 10).headline).toMatch(/^\d+% chance in 2027$/)
    expect(verdict(few, 2027, 10).detail).toMatch(/Even odds take 355 kills, and a 90% chance takes 1,1\d\d kills, about 11 years at that pace/)
  })
  it('a challenge cape has no chance, only how hard it is', () => {
    const it = planResolutions(['item:infernal-cape'], { skills: at(70), now: DEC }).items[0]
    expect(it.chance).toBeNull()
    expect(verdict(it, 2027, 10)).toMatchObject({ tone: 'goal', headline: 'Endgame challenge' })
  })
  it('chances are never shown as a sure thing or an impossibility', () => {
    expect(chanceText(0.004)).toBe('Under 1%')
    expect(chanceText(0.999)).toBe('Over 99%')
    expect(chanceText(0.624)).toBe('62%')
  })
  it('items do not change the hours, and an items-only set has a headline of its own', () => {
    const only = planResolutions(['item:abyssal-whip:10'], { skills: at(70), now: DEC })
    expect(only.together.count).toBe(0)
    expect(headline(only)).toMatch(/^Abyssal whip: \d+% chance in 2027$/)
    const two = planResolutions(['item:abyssal-whip:10', 'item:dragon-boots:10'], { skills: at(70), now: DEC })
    expect(headline(two)).toMatch(/^2 item goals, about \d(\.\d)? of them expected in 2027$/)
    expect(headline(planResolutions(['item:fire-cape'], { skills: at(70), now: DEC }))).toBe('Fire cape: a challenge for 2027')
    const mixed = planResolutions(['all-80', 'item:abyssal-whip:10'], { skills: at(70), hoursPerWeek: 60, now: DEC })
    const alone = planResolutions(['all-80'], { skills: at(70), hoursPerWeek: 60, now: DEC })
    expect(mixed.together.hours).toBe(alone.together.hours)
    expect(headline(mixed)).toBe(headline(alone))
  })
  it('the card carries an item with its rate, its chance and no bar', () => {
    const c = cardModel(planResolutions(['all-80', 'item:abyssal-whip:10'], { skills: at(70), hoursPerWeek: 60, now: DEC }))
    const row = c.rows.find((r) => r.id === 'item:abyssal-whip:10')
    expect(row).toMatchObject({ title: 'Abyssal whip', sub: '1 in 512 per kill', bar: null, item: { name: 'Abyssal whip' } })
    expect(row.when).toMatch(/^\d+% in 2027$/)
    expect(row.meter).toBeGreaterThan(0.5)
    expect(c.rows[0].sub).toMatch(/of training$/)
  })
  it('survives the link, with and without the kills a week', () => {
    const q = resolutionQuery({ ids: ['item:twisted-bow', 'item:abyssal-whip:25', 'max-cape'] })
    expect(q.r).toBe('i_twisted-bow,i_abyssal-whip_25,max-cape')
    expect(parseResolutionQuery(q).ids).toEqual(['item:twisted-bow', 'item:abyssal-whip:25', 'max-cape'])
    expect(parseResolutionQuery({ r: 'i_nonsense,i_osmumtens-fang' }).ids).toEqual([])
  })
})

describe('the year as a schedule', () => {
  const run = (ids, o = {}) => scheduleResolutions(planResolutions(ids, { skills: at(70), hoursPerWeek: 20, now: DEC, ...o }))
  it('lays the goals end to end, each starting where the last ended', () => {
    const s = run(['skill:Cooking', 'skill:Farming', 'skill:Slayer'])
    expect(s.segments).toHaveLength(3)
    expect(s.segments[0].left).toBeCloseTo(0, 2)
    for (let i = 1; i < s.segments.length; i++) {
      expect(s.segments[i].start.getTime()).toBe(s.segments[i - 1].playedBy.getTime())
      expect(s.segments[i].left).toBeGreaterThanOrEqual(s.segments[i - 1].left)
    }
    expect(s.finish.getTime()).toBe(Math.max(...s.segments.map((x) => x.finish.getTime())))
  })
  it('does the quickest first, and the ones with a date before the rest by date', () => {
    const plain = run(['skill:Slayer', 'skill:Cooking']).segments.map((x) => x.title)
    expect(plain[0]).not.toBe(plain[1])
    const hrs = run(['skill:Slayer', 'skill:Cooking']).segments.map((x) => x.hours)
    expect(hrs[0]).toBeLessThanOrEqual(hrs[1])
    const dated = run(['skill:Cooking', 'skill:Slayer@2027-03-01']).segments
    expect(dated[0].title).toContain('Slayer')
    expect(dated[0].mark).toBeGreaterThan(0)
  })
  it('ends where all of them together end, with a skill two goals share trained once', () => {
    const ids = ['max-cape', 'skill:Slayer']
    const r = planResolutions(ids, { skills: at(70), hoursPerWeek: 20, now: DEC })
    const s = scheduleResolutions(r)
    expect(s.finish.getTime()).toBeCloseTo(r.together.finish.getTime(), -3)
    const sum = s.segments.reduce((n, x) => n + x.hours, 0)
    expect(sum).toBeCloseTo(r.together.hours, 3)
  })
  it('marks a goal that runs past the year or past its date, and keeps item goals apart', () => {
    const s = run(['max-cape', 'item:abyssal-whip:10'], { hoursPerWeek: 5 })
    expect(s.segments[0].over).toBe(true)
    expect(s.segments[0].tone).toBe('short')
    expect(s.segments[0].left + s.segments[0].width).toBeLessThanOrEqual(1)
    expect(s.rolling.map((x) => x.title)).toEqual(['Abyssal whip'])
    expect(s.segments.some((x) => x.title === 'Abyssal whip')).toBe(false)
    const late = run(['skill:Slayer@2027-02-01'], { hoursPerWeek: 5 }).segments[0]
    expect(late.late).toBe(true)
  })
  it('has nothing to schedule for finished goals or items alone', () => {
    const s = run(['item:abyssal-whip:10'])
    expect(s.segments).toEqual([])
    expect(s.finish).toBeNull()
  })
})

describe('crops that take days to grow', () => {
  const plan = (ids, o = {}) => planResolutions(ids, { skills: at(70), hoursPerWeek: 40, now: DEC, ...o })
  it('lands a Farming goal when the crops have grown, not when the hours of farming are done', () => {
    const farming = plan(['skill:Farming']).items[0]
    const byHours = new Date(plan(['skill:Farming']).span.start.getTime() + (farming.hours / 40) * 7 * 86_400_000)
    expect(farming.hours).toBeLessThan(20)
    expect(farming.waitDays).toBeGreaterThan(30)
    expect(farming.finish.getTime()).toBeGreaterThan(byHours.getTime() + 20 * 86_400_000)
    expect(verdict(farming, 2027, 40).detail).toMatch(/^Crops take about \d+ days to grow/)
  })
  it('does not change a skill with nothing to wait for', () => {
    const mining = plan(['skill:Mining']).items[0]
    expect(mining.waitDays).toBe(0)
    expect(mining.finish.getTime()).toBeCloseTo(plan(['skill:Mining']).span.start.getTime() + (mining.hours / 40) * 7 * 86_400_000, -3)
  })
  it('puts the wait into all of them together and into the year schedule', () => {
    const r = plan(['skill:Farming', 'skill:Mining'])
    const farming = r.items[0]
    expect(r.together.finish.getTime()).toBeGreaterThanOrEqual(farming.finish.getTime())
    const sched = scheduleResolutions(r)
    expect(sched.segments.find((x) => x.title === '99 Farming').finish.getTime()).toBeGreaterThanOrEqual(farming.finish.getTime())
    expect(sched.finish.getTime()).toBe(Math.max(...sched.segments.map((x) => x.finish.getTime())))
  })
})

describe('one goal for each skill', () => {
  it('keeps the first of several goals for a skill and drops the rest', () => {
    expect(onePerSkill(['skill:Mining', 'goal:Mining:6517253', 'max-cape', 'goal:Slayer:1000000', 'skill:Slayer'])).toEqual(['skill:Mining', 'max-cape', 'goal:Slayer:1000000'])
    expect(onePerSkill(['max-cape', 'quest-cape'])).toEqual(['max-cape', 'quest-cape'])
  })
  it('a link with two goals for one skill opens with one', () => {
    expect(parseResolutionQuery({ r: 's-mining,g-mining-6517253,s-cooking' }).ids).toEqual(['skill:Mining', 'skill:Cooking'])
  })
})

describe('the picture says what the timeline says', () => {
  const month = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  it('gives each goal the date the timeline reaches it, one after another, in the timeline order', () => {
    const r = planResolutions(['skill:Cooking', 'skill:Farming', 'skill:Slayer', 'skill:Mining'], { skills: at(70), hoursPerWeek: 40, now: DEC })
    const sched = scheduleResolutions(r)
    const card = cardModel(r)
    expect(card.rows.map((x) => x.id)).toEqual(sched.segments.map((x) => x.id))
    sched.segments.forEach((seg, i) => expect(card.rows[i].when).toContain(`By ${month(seg.finish)}`))
    // not every goal on its own from 1 January: the later ones land later
    const months = new Set(card.rows.map((x) => x.when))
    expect(months.size).toBeGreaterThan(1)
  })
  it('puts the item goals after the training and the finished ones last', () => {
    const r = planResolutions(['skill:Cooking', 'item:twisted-bow:10', 'goal:Mining:1000'], { skills: at(70), hoursPerWeek: 40, now: DEC })
    expect(cardModel(r).rows.map((x) => x.id)).toEqual(['skill:Cooking', 'item:twisted-bow:10', 'goal:Mining:1000'])
  })
})

describe('choosing the order', () => {
  const ids = ['skill:Runecraft', 'skill:Mining', 'skill:Fishing']
  it('does the quickest first until an order is chosen, then follows the list', () => {
    const quick = scheduleResolutions(planResolutions(ids, { skills: at(70), hoursPerWeek: 40, now: DEC }))
    const hours = quick.segments.map((s) => s.hours)
    expect(hours).toEqual([...hours].sort((a, b) => a - b))
    const chosen = scheduleResolutions(planResolutions(ids, { skills: at(70), hoursPerWeek: 40, now: DEC, ordered: true }))
    expect(chosen.segments.map((s) => s.id)).toEqual(ids)
    expect(chosen.segments.map((s) => s.id)).not.toEqual(quick.segments.map((s) => s.id))
    // each starts where the one before was played to, so the first one chosen starts the year
    expect(chosen.segments[0].start.getTime()).toBeLessThan(chosen.segments[1].start.getTime())
  })
  it('puts the picture in the chosen order too', () => {
    const r = planResolutions(ids, { skills: at(70), hoursPerWeek: 40, now: DEC, ordered: true })
    expect(cardModel(r).rows.map((x) => x.id)).toEqual(ids)
  })
  it('keeps the chosen order in the link, and reads it back', () => {
    const q = resolutionQuery({ name: 'Zezima', ids, ordered: true })
    expect(q.o).toBe('1')
    expect(parseResolutionQuery(q).ordered).toBe(true)
    expect(resolutionQuery({ name: 'Zezima', ids }).o).toBeUndefined()
    expect(parseResolutionQuery(resolutionQuery({ ids })).ordered).toBeUndefined()
  })
})

describe('training style', () => {
  const ids = ['skill:Fishing', 'skill:Mining']
  const total = (strategy) => planResolutions(ids, { skills: at(60), hoursPerWeek: 40, now: DEC, strategy }).together.hours
  it('changes the hours: the cheapest way is not faster than the fastest', () => {
    const fast = total(STRATEGIES[0].id)
    const cheap = total(STRATEGIES.find((x) => x.token === 'cheap').id)
    expect(cheap).toBeGreaterThanOrEqual(fast)
    expect(planResolutions(ids, { skills: at(60), hoursPerWeek: 40, now: DEC, strategy: STRATEGIES.find((x) => x.token === 'cheap').id }).strategy).toBe(STRATEGIES.find((x) => x.token === 'cheap').id)
  })
  it('is the fastest when nothing, or something unknown, is given', () => {
    expect(planResolutions(ids, { skills: at(60), now: DEC }).strategy).toBe(STRATEGIES[0].id)
    expect(planResolutions(ids, { skills: at(60), now: DEC, strategy: 'nonsense' }).strategy).toBe(STRATEGIES[0].id)
    expect(total('nonsense')).toBe(total(STRATEGIES[0].id))
  })
  it('keeps the style in the link, and reads it back', () => {
    const q = resolutionQuery({ ids, strategy: STRATEGIES.find((x) => x.token === 'afk').id })
    expect(q.m).toBe('afk')
    expect(parseResolutionQuery(q).strategy).toBe(STRATEGIES.find((x) => x.token === 'afk').id)
    expect(resolutionQuery({ ids, strategy: STRATEGIES[0].id }).m).toBeUndefined()
    expect(parseResolutionQuery({ r: 'max-cape', m: 'weird' }).strategy).toBeUndefined()
  })
})

describe('the picture has no estimated dates', () => {
  const r = planResolutions(['skill:Cooking', 'skill:Mining', 'item:twisted-bow:10'], { skills: at(70), hoursPerWeek: 40, now: DEC })
  const card = cardModel(r)
  const month = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d|20)/
  it('puts the hours on each goal, and the chance on an item', () => {
    const skills = card.rows.filter((x) => x.skill)
    skills.forEach((x) => expect(x.tag).toMatch(/\d h$|^\d+(\.\d)? h$|h$/))
    expect(card.rows.find((x) => x.item).tag).toMatch(/%|challenge|chance/i)
  })
  it('says the set fits, with no month in it', () => {
    expect(card.pictureHeadline).toMatch(/^2 resolutions, all fit in 2027$/)
    expect(card.together.tag).toBe('Fits in 2027')
    for (const text of [card.pictureHeadline, card.together.tag, ...card.rows.map((x) => x.tag)]) expect(text).not.toMatch(month)
  })
})

describe('the level a goal starts from, on the picture', () => {
  it('gives the current level for a goal in one skill, and nothing for a group or a goal already met', () => {
    const r = planResolutions(['skill:Cooking', 'all-90'], { skills: at(70), hoursPerWeek: 40, now: DEC })
    const rows = cardModel(r).rows
    expect(rows.find((x) => x.id === 'skill:Cooking').from).toBe(70)
    expect(rows.find((x) => x.id === 'skill:Cooking').heading).toBe('70 → 99 Cooking')
    expect(rows.find((x) => x.id === 'all-90').heading).toBe('Every skill to 90')
    const xp = cardModel(planResolutions(['goal:Mining:13034431'], { skills: at(70), hoursPerWeek: 40, now: DEC })).rows[0]
    expect(xp.heading).toMatch(/^70 → .+ Mining$/)
    const item = cardModel(planResolutions(['item:twisted-bow:10'], { skills: at(70), hoursPerWeek: 40, now: DEC })).rows[0]
    expect(item.heading).toBe(item.title)
    expect(rows.find((x) => x.id === 'all-90').from).toBeNull()
    const done = planResolutions(['skill:Cooking'], { skills: at(99), hoursPerWeek: 40, now: DEC })
    expect(cardModel(done).rows[0].from).toBeNull()
  })
})

