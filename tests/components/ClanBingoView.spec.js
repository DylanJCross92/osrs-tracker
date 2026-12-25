// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ClanBingoView from '@/views/ClanBingoView.vue'
import { clansApi } from '@/api/clans'
import { ApiError } from '@/api/client'

vi.mock('@/api/clans', () => ({ clansApi: { bingo: vi.fn(), get: vi.fn(), bingoTick: vi.fn(), bingoUntick: vi.fn(), bingoPlayer: vi.fn(), bingoCancel: vi.fn() } }))
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { slug: 'iron-clan', id: '4' } }) }))
const RouterLink = { props: ['to'], template: '<a><slot /></a>' }
const mountIt = () => mount(ClanBingoView, { global: { stubs: { RouterLink } } })

const tiles = [
  { id: 1, position: 0, kind: 'activity', name: 'Zulrah', target: 25, note: '' },
  { id: 2, position: 1, kind: 'manual', name: '', target: 0, note: 'Get a pet' },
  { id: 3, position: 2, kind: 'skill_level', name: 'Slayer', target: 90, note: '' },
  { id: 4, position: 3, kind: 'free', name: '', target: 0, note: '' },
  ...Array.from({ length: 5 }, (_, i) => ({ id: 5 + i, position: 4 + i, kind: 'manual', name: '', target: 0, note: `Extra ${i}` })),
]
const progressFor = (done) => {
  const p = {}
  for (const t of tiles) p[t.id] = { progress: 0, goal: t.kind === 'activity' ? 25 : 1, done: false, doneAt: null, source: null, proof: '' }
  p[4] = { progress: 1, goal: 1, done: true, doneAt: null, source: 'free', proof: '' }
  for (const id of done) p[id] = { ...p[id], progress: p[id].goal, done: true, doneAt: '2026-12-25T10:00:00Z', source: 'auto' }
  p[1] = done.includes(1) ? p[1] : { ...p[1], progress: 12 }
  return p
}
const data = (over = {}) => ({
  event: { id: 4, title: 'Winter bingo', mode: 'team', size: 3, status: 'running', startsAt: '2026-12-24T00:00:00Z', endsAt: '2027-01-30T00:00:00Z', clan: { slug: 'iron-clan', name: 'Iron Clan' } },
  tiles,
  teams: [
    { id: 10, name: 'Red', colour: '#e8605d', members: [{ username: 'zezima', displayName: 'Zezima', pending: false }], progress: progressFor([1, 3]), tiles: 3, lines: 0, blackout: false, rank: 1, lastDoneAt: '2026-12-25T10:00:00Z' },
    { id: 11, name: 'Blue', colour: '#5aa9e6', members: [{ username: 'woox', displayName: 'Woox', pending: true }], progress: progressFor([]), tiles: 1, lines: 0, blackout: false, rank: 2, lastDoneAt: null },
  ],
  winner: null,
  viewer: { role: 'owner', canManage: true },
  ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  clansApi.get.mockResolvedValue({ members: [{ username: 'Zezima', displayName: 'Zezima' }, { username: 'Lynx', displayName: 'Lynx Titan' }] })
})

describe('the bingo page', () => {
  it('shows a loading skeleton, then the board and the standings', async () => {
    clansApi.bingo.mockResolvedValue(data())
    const w = mountIt()
    expect(w.find('[aria-busy="true"]').exists()).toBe(true)
    await flushPromises()
    expect(clansApi.bingo).toHaveBeenCalledWith('iron-clan', '4')
    expect(w.find('[aria-busy="true"]').exists()).toBe(false)
    expect(w.find('h1').text()).toBe('Winter bingo')
    const board = w.findAll('.cbg-tile')
    expect(board).toHaveLength(9)
    expect(board[0].text()).toContain('25 Zulrah kills')
    expect(board[3].text()).toContain('Free')
    const standings = w.findAll('.cbg-stand li').map((l) => l.text())
    expect(standings[0]).toContain('Red')
    expect(standings[0]).toContain('3 / 9')
    expect(standings[1]).toContain('Waiting for starting numbers')
  })

  it('shows one team\'s progress on each tile when a team is picked', async () => {
    clansApi.bingo.mockResolvedValue(data())
    const w = mountIt()
    await flushPromises()
    await w.findAll('.cbg-tab').find((b) => b.text().includes('Red')).trigger('click')
    const board = w.findAll('.cbg-tile')
    expect(board[0].classes()).toContain('done')
    expect(board[0].text()).toContain('✓')
    expect(board[1].text()).toContain('Not yet')
    await w.findAll('.cbg-tab').find((b) => b.text().includes('Blue')).trigger('click')
    expect(w.findAll('.cbg-tile')[0].text()).toContain('12 / 25')
  })

  it('lets a leader tick and untick a manual tile, then reloads', async () => {
    clansApi.bingo.mockResolvedValue(data())
    clansApi.bingoTick.mockResolvedValue({ ok: true })
    const w = mountIt()
    await flushPromises()
    await w.findAll('.cbg-tile')[1].trigger('click')
    expect(w.find('.cbg-pop').text()).toContain('Get a pet')
    await w.find('.cbg-pop-proof-field input').setValue('https://i.imgur.com/x.png')
    const tick = w.findAll('.cbg-pop-act button').find((b) => b.text() === 'Tick it off')
    await tick.trigger('click')
    await flushPromises()
    expect(clansApi.bingoTick).toHaveBeenCalledWith('iron-clan', 4, 2, 10, 'https://i.imgur.com/x.png')
    expect(clansApi.bingo).toHaveBeenCalledTimes(2)
  })

  it('opens a card for a tile with a row per team, the first to finish marked, and closes again', async () => {
    clansApi.bingo.mockResolvedValue(data())
    const w = mountIt()
    await flushPromises()
    await w.findAll('.cbg-tile')[0].trigger('click')
    const rows = w.findAll('.cbg-pop-teams li')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Red')
    expect(rows[0].text()).toContain('Done')
    expect(rows[0].find('.cbg-pop-first').exists()).toBe(true)
    expect(rows[1].text()).toContain('Blue')
    expect(w.find('.cbg-pop').text()).toContain('1 of 2 teams have this one')
    expect(w.find('.cbg-pop-bar').exists()).toBe(true)
    await w.findAll('.cbg-tile')[0].trigger('click')
    expect(w.find('.cbg-pop').exists()).toBe(false)
    await w.findAll('.cbg-tile')[0].trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('.cbg-pop').exists()).toBe(false)
  })

  it('shows a team breakdown: totals per team, and who added what once a team is opened', async () => {
    const d = data()
    d.teams[0].members = [
      { username: 'zezima', displayName: 'Zezima', pending: false, stats: { gains: { 1: 25, 3: 1 }, xp: 1_200_000, kills: 25, levels: 1 } },
      { username: 'lynx', displayName: 'Lynx Titan', pending: false, stats: { gains: {}, xp: 0, kills: 0, levels: 0 } },
    ]
    clansApi.bingo.mockResolvedValue(d)
    const w = mountIt()
    await flushPromises()
    const rows = w.findAll('.cbg-bt-team')
    expect(rows).toHaveLength(2)
    expect(rows[0].find('.cbg-bt-row').text()).toContain('Red')
    expect(rows[0].find('.cbg-bt-row').text()).toContain('1.2M')
    expect(rows[0].find('.cbg-bt-row').text()).toContain('25')
    // The leading team starts open, with its players and the goals they moved.
    expect(rows[0].findAll('.cbg-bt-players li')).toHaveLength(2)
    expect(rows[0].find('.cbg-bt-players').text()).toContain('Zulrah 25')
    expect(rows[0].find('.cbg-bt-players').text()).toContain('Reached 90 Slayer')
    expect(rows[1].find('.cbg-bt-players').exists()).toBe(false)
    await rows[1].find('.cbg-bt-row').trigger('click')
    expect(w.findAll('.cbg-bt-team')[1].find('.cbg-bt-players').text()).toContain('Waiting for starting numbers')
    await rows[0].find('.cbg-bt-row').trigger('click')
    expect(w.findAll('.cbg-bt-team')[0].find('.cbg-bt-players').exists()).toBe(false)
  })

  it('has no breakdown before the bingo starts', async () => {
    const d = data()
    d.event.status = 'scheduled'
    clansApi.bingo.mockResolvedValue(d)
    const w = mountIt()
    await flushPromises()
    expect(w.find('.cbg-bt').exists()).toBe(false)
  })

  it('only offers ticks to leaders, and only for manual tiles', async () => {
    clansApi.bingo.mockResolvedValue(data({ viewer: { role: null, canManage: false } }))
    const w = mountIt()
    await flushPromises()
    await w.findAll('.cbg-tile')[1].trigger('click')
    expect(w.findAll('.cbg-pop-act button')).toHaveLength(0)
    expect(w.find('.cbg-move').exists()).toBe(false)
    expect(w.find('.cbg-cancel').exists()).toBe(false)
    expect(clansApi.get).not.toHaveBeenCalled()

    clansApi.bingo.mockResolvedValue(data())
    const lead = mountIt()
    await flushPromises()
    await lead.findAll('.cbg-tile')[0].trigger('click')
    expect(lead.findAll('.cbg-pop-act button')).toHaveLength(0)
  })

  it('lets a leader move a player and add a clan member who is not playing yet', async () => {
    clansApi.bingo.mockResolvedValue(data())
    clansApi.bingoPlayer.mockResolvedValue({ ok: true })
    const w = mountIt()
    await flushPromises()
    const rows = w.findAll('.cbg-move li')
    expect(rows.map((r) => r.find('span').text())).toEqual(['Lynx Titan', 'Woox', 'Zezima'])
    await rows[0].find('select').setValue('11')
    await flushPromises()
    expect(clansApi.bingoPlayer).toHaveBeenCalledWith('iron-clan', 4, 'lynx', 11)
    await rows[2].find('select').setValue('none')
    await flushPromises()
    expect(clansApi.bingoPlayer).toHaveBeenLastCalledWith('iron-clan', 4, 'zezima', null)
  })

  it('asks twice before cancelling', async () => {
    clansApi.bingo.mockResolvedValue(data())
    clansApi.bingoCancel.mockResolvedValue({ ok: true })
    const w = mountIt()
    await flushPromises()
    await w.find('.cbg-cancel').trigger('click')
    expect(clansApi.bingoCancel).not.toHaveBeenCalled()
    expect(w.find('.cbg-cancel').text()).toContain('Press again')
    await w.find('.cbg-cancel').trigger('click')
    await flushPromises()
    expect(clansApi.bingoCancel).toHaveBeenCalledWith('iron-clan', 4)
  })

  it('announces the winner of a finished bingo', async () => {
    clansApi.bingo.mockResolvedValue(data({ event: { ...data().event, status: 'finished' }, winner: { name: 'Red', tiles: 9, blackout: true } }))
    const w = mountIt()
    await flushPromises()
    expect(w.find('.cbg-win').text()).toContain('Red won with a full board')
    expect(w.find('.cbg-move').exists()).toBe(false)
  })

  it('says so when the bingo does not exist', async () => {
    clansApi.bingo.mockRejectedValue(new ApiError('nope', 404))
    const w = mountIt()
    await flushPromises()
    expect(w.text()).toContain('Bingo not found')
  })
})
