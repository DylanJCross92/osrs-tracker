import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const deleteVisitor = vi.hoisted(() => vi.fn(async () => ({ events: 3 })))
vi.mock('@/api/stats', () => ({
  statsApi: {
    deleteVisitor,
    searchVisitors: vi.fn(async () => ({ visitors: [], capped: false })),
    visitors: vi.fn(async () => ({
      days: 30,
      visitors: [
        { key: 'a:9', kind: 'account', label: 'Zezima', sub: 'me@example.com', events: 12, pages: 7, first: '2026-11-17T10:00:00Z', last: new Date().toISOString() },
        { key: `v:${'ab'.repeat(16)}`, kind: 'visitor', label: 'Visitor ababab', sub: '', events: 3, pages: 3, first: '2026-11-18T10:00:00Z', last: '2026-11-18T10:05:00Z' },
      ],
    })),
    journey: vi.fn(async (key) => ({
      key,
      kind: key.startsWith('v:') ? 'visitor' : 'account',
      label: 'Zezima',
      sub: 'me@example.com',
      days: 30,
      count: 3,
      pages: 2,
      first: '2026-11-18T10:00:00Z',
      last: '2026-11-18T10:05:00Z',
      daily: [{ day: '2026-11-17', n: 0 }, { day: '2026-11-18', n: 3 }],
      sessions: [
        {
          start: '2026-11-18T10:00:00Z',
          end: '2026-11-18T10:05:00Z',
          events: [
            { at: '2026-11-18T10:05:00Z', name: 'plan_share', props: { method: 'copy_link' } },
            { at: '2026-11-18T10:02:00Z', name: 'search_started', props: {} },
            { at: '2026-11-18T10:00:00Z', name: 'spa_page_view', props: { page_path: '/' } },
          ],
        },
      ],
    })),
  },
}))

import StatsVisitors from '@/components/admin/stats/StatsVisitors.vue'
import { statsApi } from '@/api/stats'

describe('Visitors tab', () => {
  it('lists people, and shows one person\'s steps in order when picked', async () => {
    const w = mount(StatsVisitors, { props: { days: 30 }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    const rows = w.findAll('.vz-person')
    expect(rows).toHaveLength(2)
    // A person with a claimed player is named by it, with the email small underneath.
    expect(rows[0].find('b').text()).toBe('Zezima')
    expect(rows[0].text()).toContain('me@example.com')
    expect(rows[0].find('.vz-av').text()).toBe('Z')
    expect(rows[1].text()).toContain('Visitor ababab')
    // The most recent visitor is open without a click.
    expect(rows[0].classes()).toContain('on')
    const steps = w.findAll('.vz-steps li.vz-step').map((li) => li.text())
    expect(steps).toHaveLength(3)
    expect(steps[0]).toContain('Plan share')
    expect(steps[0]).toContain('method: copy_link')
    expect(steps[1]).toContain('Started typing a player name')
    expect(steps[2]).toContain('Viewed')
    expect(w.text()).toContain('Signed-in account')
  })

  it('has no notice under the list', async () => {
    const w = mount(StatsVisitors, { props: { days: 30 }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    expect(w.find('.vz-list .st-note').exists()).toBe(false)
  })

  it('filters the list', async () => {
    const w = mount(StatsVisitors, { props: { days: 30 }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    await w.find('input[type=search]').setValue('zezima')
    expect(w.findAll('.vz-person')).toHaveLength(1)
    // The email is still searchable.
    await w.find('input[type=search]').setValue('me@example')
    expect(w.findAll('.vz-person')).toHaveLength(1)
  })

  it('searches what people did, lists them with the step that matched and marks it in their journey', async () => {
    vi.useFakeTimers()
    statsApi.searchVisitors.mockResolvedValueOnce({
      visitors: [{ key: 'a:77', kind: 'account', label: 'Older Player', sub: '', events: 4, pages: 2, first: '2026-11-01T10:00:00Z', last: '2026-11-02T10:00:00Z', hits: 2, match: { name: 'plan_share', props: { method: 'copy_link' }, at: '2026-11-02T10:00:00Z' } }],
      capped: false,
    })
    const w = mount(StatsVisitors, { props: { days: 30 }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    await w.find('input[type=search]').setValue('copy_link')
    expect(w.text()).toContain('Searching what people did')
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(statsApi.searchVisitors).toHaveBeenLastCalledWith(30, 'copy_link')
    // Found by what they did, although they are not in the recent list.
    const rows = w.findAll('.vz-person')
    expect(rows).toHaveLength(1)
    expect(rows[0].text()).toContain('Older Player')
    expect(rows[0].find('.vz-match').text()).toBe('Plan share method: copy_link · 2 matching steps')
    expect(w.text()).toContain('1 visitor matching')
    // The open journey marks the step that matches.
    const marked = w.findAll('.vz-steps li.is-match')
    expect(marked).toHaveLength(1)
    expect(marked[0].text()).toContain('Plan share')
    vi.useRealTimers()
  })

  it('deletes one browser visitor after asking, and never offers it for an account', async () => {
    const w = mount(StatsVisitors, { props: { days: 30 }, global: { stubs: { StatChart: true } }, attachTo: document.body })
    await flushPromises()
    // The first (signed-in account) has no delete button.
    expect(w.find('.vz-delete').exists()).toBe(false)
    await w.findAll('.vz-person')[1].trigger('click')
    await flushPromises()
    await w.find('.vz-delete').trigger('click')
    expect(deleteVisitor).not.toHaveBeenCalled()
    expect(document.body.querySelector('.modal-card').textContent).toContain('Delete this visitor?')
    document.body.querySelector('.modal-card .po-delete').click()
    await flushPromises()
    expect(deleteVisitor).toHaveBeenCalledWith(`v:${'ab'.repeat(16)}`)
    w.unmount()
  })

  it('opens the person a link asks for, even when they are not among the recent visitors', async () => {
    const older = `v:${'cd'.repeat(16)}`
    statsApi.journey.mockClear()
    const w = mount(StatsVisitors, { props: { days: 30, select: older }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    expect(statsApi.journey.mock.calls).toEqual([[older, 30]])
    expect(w.find('.vz-person.on').exists()).toBe(false)
    // Still them after the range changes, until someone else is tapped.
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(statsApi.journey.mock.calls.at(-1)).toEqual([older, 7])
    await w.findAll('.vz-person')[1].trigger('click')
    await flushPromises()
    expect(statsApi.journey.mock.calls.at(-1)).toEqual([`v:${'ab'.repeat(16)}`, 7])
  })

  it('says so when the person asked for did nothing in the time shown', async () => {
    statsApi.journey.mockResolvedValueOnce({ key: 'a:77', kind: 'account', label: 'Quiet One', sub: '', days: 7, count: 0, pages: 0, first: null, last: null, daily: [], sessions: [] })
    const w = mount(StatsVisitors, { props: { days: 7, select: 'a:77' }, global: { stubs: { StatChart: true } } })
    await flushPromises()
    expect(w.text()).toContain('Quiet One')
    expect(w.text()).toContain('Nothing recorded for them in the last 7 days. A longer time range may show their visits.')
  })
})
