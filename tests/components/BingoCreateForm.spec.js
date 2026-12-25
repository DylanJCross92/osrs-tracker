// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import BingoCreateForm from '@/components/clans/BingoCreateForm.vue'
import { clansApi } from '@/api/clans'
import { ApiError } from '@/api/client'

vi.mock('@/api/clans', () => ({ clansApi: { createBingo: vi.fn() } }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ activities: [] })) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const members = [
  { username: 'zezima', displayName: 'Zezima', overallLevel: 2200 },
  { username: 'woox', displayName: 'Woox', overallLevel: 2100 },
  { username: 'lynx', displayName: 'Lynx Titan', overallLevel: 2000 },
  { username: 'b0aty', displayName: 'B0aty', overallLevel: 1900 },
]
const mountIt = () => mount(BingoCreateForm, { props: { clan: { slug: 'iron-clan', name: 'Iron Clan' }, members } })
const pill = (w, text) => w.findAll('.cmt-pill, .cbg-link').find((b) => b.text() === text)

beforeEach(() => vi.clearAllMocks())

describe('the start a bingo form', () => {
  it('opens with a title, a 5x5 board with a free centre and two teams', () => {
    const w = mountIt()
    expect(w.find('input[type="text"]').element.value).toBe('Iron Clan bingo')
    expect(w.findAll('.cbg-cell')).toHaveLength(25)
    expect(w.find('.cbg-cell.free').exists()).toBe(true)
    expect(w.findAll('.cbg-team')).toHaveLength(2)
  })

  it('will not start with unfinished tiles or nobody on a team', async () => {
    const w = mountIt()
    await w.find('form').trigger('submit')
    expect(w.find('.auth-error').text()).toMatch(/Tile 1 is not finished/)
    expect(clansApi.createBingo).not.toHaveBeenCalled()
  })

  it('fills a preset board, splits the members evenly and sends it', async () => {
    clansApi.createBingo.mockResolvedValue({ id: 9, title: 'Iron Clan bingo' })
    const w = mountIt()
    await w.find('.cbg-fill').trigger('click')
    expect(w.findAll('.cbg-cell.empty')).toHaveLength(0)
    await pill(w, 'Split members evenly').trigger('click')
    expect(w.findAll('.cbg-team small').map((s) => s.text())).toEqual(['2 players', '2 players'])
    await w.find('form').trigger('submit')
    await flushPromises()
    const [slug, body] = clansApi.createBingo.mock.calls[0]
    expect(slug).toBe('iron-clan')
    expect(body).toMatchObject({ title: 'Iron Clan bingo', mode: 'team', size: 5, freeCentre: true })
    expect(body.tiles).toHaveLength(25)
    expect(body.tiles[12]).toEqual({ kind: 'free' })
    expect(body.teams).toHaveLength(2)
    expect(body.teams.flatMap((t) => t.players).sort()).toEqual(['b0aty', 'lynx', 'woox', 'zezima'])
    expect(w.emitted('created')[0][0]).toMatchObject({ id: 9 })
  })

  it('moves a member to a team from the list', async () => {
    const w = mountIt()
    const select = w.findAll('.cbg-members li').find((l) => l.text().includes('Zezima')).find('select')
    await select.setValue('1')
    expect(w.findAll('.cbg-team small').map((s) => s.text())).toEqual(['0 players', '1 player'])
    await select.setValue('-1')
    expect(w.findAll('.cbg-team small').map((s) => s.text())).toEqual(['0 players', '0 players'])
  })

  it('resizes the board and keeps the tiles already filled in', async () => {
    const w = mountIt()
    await w.findAll('.cbg-cell')[0].trigger('click')
    await w.find('.cbg-edit input[type="text"]').setValue('Get a pet')
    await pill(w, '3×3').trigger('click')
    expect(w.findAll('.cbg-cell')).toHaveLength(9)
    expect(w.findAll('.cbg-cell')[0].text()).toContain('Get a pet')
    expect(w.find('.cbg-cell.free').exists()).toBe(true)
    await pill(w, '4×4').trigger('click')
    expect(w.find('.cbg-cell.free').exists()).toBe(false)
  })

  it('hides the team builder for a solo bingo', async () => {
    const w = mountIt()
    await pill(w, 'Everyone solo').trigger('click')
    expect(w.find('.cbg-teams').exists()).toBe(false)
    expect(w.text()).toContain('Everyone in the clan gets a card of their own')
  })

  it('shows what the server said when it refuses', async () => {
    clansApi.createBingo.mockRejectedValue(new ApiError('A clan can have 3 bingos going at once.', 409))
    const w = mountIt()
    await w.find('.cbg-fill').trigger('click')
    await pill(w, 'Split members evenly').trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.auth-error').text()).toContain('3 bingos going at once')
    expect(w.emitted('created')).toBeUndefined()
  })
})

describe('typing a number for a tile', () => {
  const setup = async () => {
    const w = mountIt()
    await w.findAll('.cbg-cell')[0].trigger('click')
    await w.findAll('.cbg-seg .cmt-pill').find((b) => b.text() === 'Skill XP').trigger('click')
    await w.find('.cbg-edit select').setValue('Mining')
    const input = () => w.findAll('.cbg-edit input[type="text"]')[0]
    const type = async (text) => {
      input().element.value = text
      await input().trigger('input')
    }
    return { w, input, type }
  }

  it('shows commas as you type', async () => {
    const { w, input, type } = await setup()
    expect(input().element.value).toBe('500,000')
    await type('1234567')
    expect(input().element.value).toBe('1,234,567')
    expect(w.find('.cbg-preview-text').text()).toBe('1.23M Mining XP')
  })

  it('understands k, m and b', async () => {
    const { w, input, type } = await setup()
    await type('50k')
    expect(input().element.value).toBe('50,000')
    await type('1.5m')
    expect(input().element.value).toBe('1,500,000')
    await type('2B')
    expect(input().element.value).toBe('2,000,000,000')
    expect(w.find('.cbg-preview-text').text()).toContain('Mining XP')
  })

  it('ignores other characters', async () => {
    const { input, type } = await setup()
    await type('12abc')
    expect(input().element.value).toBe('500,000')
  })
})
