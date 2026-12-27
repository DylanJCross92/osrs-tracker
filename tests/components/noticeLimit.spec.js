import { describe, it, expect } from 'vitest'
import { MAX_NOTICES, NOTICE_IDS, isRecent } from '@/composables/noticeLimit'
import { RESOLUTIONS_NOTICE } from '@/composables/useResolutionsNotice'
import { BOT_NOTICE } from '@/composables/useDiscordBotNotice'
import { TWIN_NOTICE } from '@/composables/useTwinNotice'
import { NOTICE } from '@/composables/useFeatureNotice'

describe('how many announcement banners a visitor is walked through', () => {
  it('lists every banner, newest first', () => {
    expect(NOTICE_IDS).toEqual([RESOLUTIONS_NOTICE.id, BOT_NOTICE.id, TWIN_NOTICE.id, NOTICE.id])
    const starts = [RESOLUTIONS_NOTICE.from, BOT_NOTICE.from, TWIN_NOTICE.from]
    expect(starts).toEqual([...starts].sort((a, b) => b - a))
  })
  it('lets only the newest two show', () => {
    expect(MAX_NOTICES).toBe(2)
    expect(isRecent(RESOLUTIONS_NOTICE.id)).toBe(true)
    expect(isRecent(BOT_NOTICE.id)).toBe(true)
    expect(isRecent(TWIN_NOTICE.id)).toBe(false)
    expect(isRecent(NOTICE.id)).toBe(false)
    expect(isRecent('something-unlisted')).toBe(false)
  })
})
