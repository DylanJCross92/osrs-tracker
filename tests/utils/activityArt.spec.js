import { describe, expect, it } from 'vitest'
import { ACTIVITY_ART } from '@/data/activityArt'
import { activityIcon } from '@/utils/hiscoreActivities'
import { BOSS_ART } from '../../server/src/utils/wrappedBossArt.js'

describe('activity pictures', () => {
  it('uses the wiki drawing at the width needed, and the 18-pixel hiscores icon only for an activity with no drawing', () => {
    expect(decodeURIComponent(activityIcon('General Graardor', 24))).toMatch(/\/images\/w64\/General_Graardor\.png$/)
    expect(decodeURIComponent(activityIcon('General Graardor', 44))).toMatch(/\/images\/w96\/General_Graardor\.png$/)
    expect(activityIcon('Clue Scrolls (easy)')).toContain('Clue_scroll_(easy)_detail.png')
    expect(activityIcon('LMS - Rank')).toContain('/images/game/game_icon_lmsrank.png')
    expect(activityIcon('League Points')).toBeNull()
  })

  it('has every boss drawing TickGains Wrapped uses', () => {
    expect(Object.entries(BOSS_ART).filter(([name, file]) => ACTIVITY_ART[name] !== file)).toEqual([])
  })
})
