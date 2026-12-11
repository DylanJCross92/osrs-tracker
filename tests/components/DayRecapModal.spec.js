// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import DayRecapModal from '@/components/profile/DayRecapModal.vue'
import { gameDay } from '@/utils/gameDay'

vi.mock('@/api/records', () => ({ recordsApi: { get: vi.fn().mockResolvedValue({ records: [] }) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const today = () => gameDay(Date.now())
const usual = { status: 'behind', short: '12.3K XP behind', expected: 12_300, dayType: 'Friday', samples: 6 }
const open = async (day) => {
  const w = mount(DayRecapModal, { props: { day, days: [day], username: 'p', displayName: 'P' } })
  await flushPromises()
  return w
}

describe('the day recap with nothing gained', () => {
  it("today's says so and gives the same comparison as the hover on its bar", async () => {
    const w = await open({ key: today(), xp: 0, usual })
    const text = w.text()
    expect(text).toContain('No XP gained yet today')
    expect(text).toContain('Versus usual by now')
    expect(text).toContain('12.3K XP behind')
    expect(text).toContain('Usual Friday: 12.3K XP, from 6 Fridays')
  })

  it("today's still reads well when there is not enough history to compare", async () => {
    const w = await open({ key: today(), xp: 0 })
    expect(w.text()).toContain('No XP gained yet today')
    expect(w.text()).not.toContain('Versus usual')
  })

  it('an earlier day just says nothing was gained', async () => {
    const w = await open({ key: '2020-01-02', xp: 0 })
    expect(w.text()).toContain('No XP gained on this day.')
    expect(w.text()).not.toContain('Versus usual')
  })
})
