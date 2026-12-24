import { describe, it, expect } from 'vitest'
import { gainText, gainUnit, iconForName, isActivityRace, metricIcon, metricLabel, nobodyText } from '@/utils/competitionMetric'
import { WEEKLY_BOSSES, applyBotw, bossOfTheWeek, botwTitle, buildCompetitionBody, blankForm, defaultTitle } from '@/utils/competitionForm'
import { isBoss } from '@/utils/hiscoreActivities'
import { isRaceable } from '@/utils/hiscoreActivities'
import { isRaceableActivity } from '../../server/src/utils/competitions.js'

describe('competition metric words (site)', () => {
  const boss = { metric: 'activity', skill: 'Vorkath' }
  it('matches what the server says', () => {
    expect(metricLabel(boss)).toBe('Vorkath kills')
    expect(metricLabel({ metric: 'activity', skill: 'Clue Scrolls (elite)' })).toBe('Elite clues')
    expect(gainText(boss, 1)).toBe('+1 kill')
    expect(gainText(boss, 25)).toBe('+25 kills')
    expect(gainText({ metric: 'skill_xp', skill: 'Mining' }, 40_000)).toBe('+40K XP')
    expect(gainUnit({ metric: 'activity', skill: 'Clue Scrolls (all)' })).toBe('clues')
    expect(nobodyText(boss)).toBe('Nobody got a Vorkath kill')
    expect(isActivityRace(boss)).toBe(true)
    expect(isActivityRace({ metric: 'overall_xp' })).toBe(false)
  })

  it('finds a picture for each kind', () => {
    expect(metricIcon({ metric: 'overall_xp' })).toContain('overall')
    expect(metricIcon({ metric: 'skill_xp', skill: 'Mining' })).toContain('mining')
    expect(metricIcon(boss)).toContain('vorkath')
    expect(iconForName('Mining')).toContain('mining')
    // The weekly race is about overall XP, which is not one of the 24 skills.
    expect(iconForName('Overall')).toBe('/icons/skills/overall.gif')
    expect(iconForName('Vorkath')).toContain('vorkath')
  })

  it('agrees with the server on which scores can be raced', () => {
    for (const name of ['Zulrah', 'Clue Scrolls (all)', 'League Points', 'Deadman Points', 'Grid Points', 'LMS - Rank', 'PvP Arena - Rank', 'Collections Logged', '']) {
      expect(isRaceable(name)).toBe(isRaceableActivity(name))
    }
  })
})

describe('the form for an activity competition', () => {
  it('titles it from the activity and needs one chosen', () => {
    expect(defaultTitle('activity', '', 'Zulrah')).toBe('Zulrah kill race')
    expect(defaultTitle('activity', '', 'Clue Scrolls (master)')).toBe('Master clues race')
    expect(defaultTitle('activity', '', '')).toBe('Boss race')
    const form = { ...blankForm(new Date()), metric: 'activity', title: 'Snake week' }
    expect(buildCompetitionBody(form, new Date()).ok).toBe(false)
    form.activity = 'Zulrah'
    const built = buildCompetitionBody(form, new Date())
    expect(built.ok).toBe(true)
    expect(built.body).toMatchObject({ metric: 'activity', activity: 'Zulrah', skill: '' })
  })
})

describe('Boss of the Week', () => {
  it('only draws from real bosses the hiscores know', () => {
    expect(new Set(WEEKLY_BOSSES).size).toBe(WEEKLY_BOSSES.length)
    for (const b of WEEKLY_BOSSES) {
      expect(isBoss(b)).toBe(true)
      expect(isRaceable(b)).toBe(true)
    }
  })

  it('is the same boss all week and moves on at Monday', () => {
    const mon = bossOfTheWeek(new Date(2026, 11, 21, 3))
    expect(bossOfTheWeek(new Date(2026, 11, 27, 23))).toBe(mon)
    expect(bossOfTheWeek(new Date(2026, 11, 28, 1))).not.toBe(mon)
    expect(WEEKLY_BOSSES).toContain(mon)
  })

  it('sets the form up as a week of kills of that boss, and it can be sent', () => {
    const form = blankForm(new Date())
    applyBotw(form, 'Vorkath', 'now', new Date('2026-12-24T15:00:00'))
    expect(form).toMatchObject({ metric: 'activity', activity: 'Vorkath', title: botwTitle('Vorkath') })
    const built = buildCompetitionBody(form, new Date('2026-12-24T15:00:00'))
    expect(built.ok).toBe(true)
    expect(built.body).toMatchObject({ metric: 'activity', activity: 'Vorkath', title: 'Boss of the Week: Vorkath' })
    expect(new Date(built.body.endsAt) - new Date(built.body.startsAt)).toBe(7 * 86_400_000)
  })
})
