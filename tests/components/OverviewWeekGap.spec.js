// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import OverviewWeek from '@/components/profile/OverviewWeek.vue'

const day = (i, over = {}) => ({ key: `2027-01-0${i + 1}`, label: `D${i}`, xp: 0, skills: [], unavailable: false, gap: null, ...over })
const mountWeek = (days) => mount(OverviewWeek, { props: { days }, global: { stubs: { RouterLink: true } } })

describe('the week chart when the player could not be tracked', () => {
  it('says what was gained since they were last tracked and how long ago, and marks the missing days', () => {
    const since = new Date(Date.now() - 5 * 86_400_000).toISOString()
    const days = [day(0, { unavailable: true }), day(1, { unavailable: true }), day(2, { unavailable: true }), day(3, { xp: 0, gap: { xp: 4_688_254, since } }), day(4), day(5), day(6)]
    const w = mountWeek(days)
    expect(w.find('.ov-gap').text()).toContain('+4,688,254 XP gained since last tracked 5 days ago')
    expect(w.findAll('.ov-bar.is-unavailable')).toHaveLength(3)
    expect(w.text()).toContain('n/a')
  })

  it('says nothing extra for an ordinary week', () => {
    expect(mountWeek([day(0, { xp: 1000 }), day(1), day(2), day(3), day(4), day(5), day(6)]).find('.ov-gap').exists()).toBe(false)
  })
})
