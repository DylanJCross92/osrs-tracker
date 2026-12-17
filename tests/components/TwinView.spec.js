import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import TwinView from '@/views/TwinView.vue'
import { seenTwins } from '@/utils/twin'
import { ApiError } from '@/api/client'

const route = reactive({ name: 'twin', params: { username: 'Mossback' }, query: {} })
const push = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, resolve: (to) => ({ fullPath: `/twin/${to.params.username}` }) }) }))
const get = vi.fn()
vi.mock('@/api/twin', () => ({ twinApi: { get: (...a) => get(...a), imageUrl: () => '/img.png' } }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn().mockResolvedValue([]) } }))
const own = ref('')
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: own }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn() }))
vi.mock('@/stores/players', () => ({ usePlayersStore: () => ({ players: [], loadPlayer: vi.fn(), addPlayer: vi.fn() }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

const answer = (over = {}) => ({
  status: 'ok',
  player: { username: 'Mossback', displayName: 'Mossback' },
  twin: { username: 'Crag_Hollow', displayName: 'Crag_Hollow' },
  asked: false,
  match: { score: 94, tier: { key: 'identical', label: 'Identical twins' }, lag: 41, marks: 12, span: 900, pool: 3100 },
  nickname: { name: 'The Lumberjack Twins', skill: 'Woodcutting' },
  split: { a: { skill: 'Slayer', diff: 3_100_000, phrase: 'monster hunting' }, b: { skill: 'Farming', diff: 2_400_000, phrase: 'gardening' } },
  rows: [{ key: 'level:1500', label: 'Total level 1,500', a: { at: Date.UTC(2025, 2, 3) }, b: { at: Date.UTC(2025, 3, 14) }, lag: 41, quip: 'Halfway to the dream, near enough in step.' }],
  chart: { a: [[Date.UTC(2024, 0, 1), 0], [Date.UTC(2026, 0, 1), 100_000_000]], b: [[Date.UTC(2024, 0, 1), 0], [Date.UTC(2026, 0, 1), 90_000_000]] },
  others: [{ username: 'Ashen_Pike', displayName: 'Ashen_Pike', score: 91, lag: -12 }],
  peek: { who: { username: 'Ashen_Pike', displayName: 'Ashen_Pike' }, aheadDays: 12, items: [{ title: '99 Fletching', inDays: 3 }, { title: 'Total level 2,100', inDays: 8 }, { title: '120M Total XP', inDays: 12 }] },
  scanned: ['A', 'B'],
  minDays: 30,
  ...over,
})

const mounted = []
const mountView = async () => {
  const w = mount(TwinView, {
    global: {
      stubs: { RouterLink: RouterLinkStub, PlannerPlayerBox: { template: '<div class="box-stub" />' }, TwinScan: { template: '<div class="scan-stub" />' }, TwinVenn: { template: '<div class="venn-stub" />' }, TwinRaceTrack: { template: '<div class="race-stub" />' }, TwinConfetti: true, PlayerAvatar: true, CopyButton: { template: '<button class="copy-stub"><slot /></button>' }, ShareIcon: true },
    },
  })
  mounted.push(w)
  await flushPromises()
  return w
}

afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

beforeEach(() => {
  get.mockReset()
  push.mockReset()
  own.value = ''
  seenTwins.clear()
  seenTwins.add('mossback|crag_hollow')
  route.params.username = 'Mossback'
  route.query = {}
})

describe('the twin page', () => {
  it('is a finder with no name, offering the visitor\'s own player', async () => {
    route.params.username = ''
    own.value = 'Dylanz'
    const w = await mountView()
    expect(w.text()).toContain('grew just like you')
    expect(w.get('.tw-me').text()).toBe("Find Dylanz's twin")
    expect(get).not.toHaveBeenCalled()
  })

  it('tells the visitor about their own twin in the second person', async () => {
    own.value = 'Mossback'
    get.mockResolvedValue(answer())
    const w = await mountView()
    expect(w.get('h1').text()).toBe('Meet your twin, Crag_Hollow')
    expect(w.text()).toContain('about 41 days later')
    expect(w.text()).toContain('nobody follows your path more closely')
    expect(w.text()).toContain('Identical twins')
    expect(w.text()).toContain('The Lumberjack Twins')
    expect(w.find('.tw-yours').exists()).toBe(false)
  })

  it('tells someone else\'s twin in the third person and offers to find the visitor\'s own', async () => {
    get.mockResolvedValue(answer())
    const w = await mountView()
    expect(w.get('h1').text()).toBe("Crag_Hollow is Mossback's twin")
    expect(w.get('.tw-yours').text()).toContain('Now find yours')
    expect(w.findAll('.tw-others a')).toHaveLength(1)
  })

  it('shows whether the two play the same way, with the shared first 99, and who else plays like the visitor', async () => {
    get.mockResolvedValue(
      answer({
        style: { a: { key: 'skiller', label: 'Skiller', combatPct: 8, top: { skill: 'Fishing', name: 'Angler' } }, b: { key: 'fighter', label: 'Fighter', combatPct: 61, top: { skill: 'Ranged', name: 'Archer' } } },
        first99: { a: 'Fishing', b: 'Fishing' },
        kindred: [{ kind: 'style', label: 'Closest skiller', username: 'Reed_Cutter', displayName: 'Reed_Cutter', score: 70, lag: 20, style: 'Skiller' }],
      }),
    )
    const w = await mountView()
    const round = w.findAll('.tm-sec').find((s) => s.text().includes('Same kind of player?'))
    expect(round.text()).toContain('Skiller')
    expect(round.text()).toContain('Fighter')
    expect(round.text()).toContain('8% of XP in combat')
    expect(round.get('.tm-first').text()).toBe('Both got their first 99 in Fishing.')
    expect(w.text()).toContain('Closest skiller')
    expect(w.text()).toContain('Reed_Cutter')
  })

  it('shows a round for each thing there is to show, and leaves out the ones with nothing in them', async () => {
    get.mockResolvedValue(answer())
    let w = await mountView()
    expect(w.findAll('.tm-sec h2').map((h) => h.text())).toEqual(['The race', 'Same moves, same order', 'Same shape, different road', "Peek at Mossback's future", 'Show it off'])
    get.mockResolvedValue(answer({ rows: [], peek: null }))
    w = await mountView()
    expect(w.findAll('.tm-sec h2').map((h) => h.text())).toEqual(['The race', 'Same shape, different road', 'Show it off'])
  })

  it('shows the gap between the two for every milestone', async () => {
    get.mockResolvedValue(answer())
    const w = await mountView()
    expect(w.get('.tm-lag').text()).toBe('41 days behind')
    expect(w.text()).toContain('Total level 1,500')
  })

  it('asks for a chosen pair when the link names one', async () => {
    route.query = { with: 'Crag_Hollow' }
    get.mockResolvedValue(answer({ asked: true }))
    await mountView()
    expect(get).toHaveBeenCalledWith('Mossback', 'Crag_Hollow')
  })

  it('says the curves are still being worked out, and looks again by itself, rather than saying nobody matches', async () => {
    vi.useFakeTimers()
    try {
      get.mockResolvedValueOnce({ status: 'building', player: { username: 'Mossback', displayName: 'Mossback' } })
      get.mockResolvedValueOnce(answer())
      const w = await mountView()
      expect(w.text()).toContain("Lining up everyone's curves")
      await vi.advanceTimersByTimeAsync(5100)
      await flushPromises()
      expect(w.get('h1').text()).toBe("Crag_Hollow is Mossback's twin")
    } finally {
      vi.useRealTimers()
    }
  })

  it('says when a player is not tracked yet, and when there is too little history', async () => {
    get.mockRejectedValueOnce(new ApiError('Player not found.', 404))
    let w = await mountView()
    expect(w.text()).toContain('We do not track Mossback yet')
    get.mockResolvedValueOnce({ status: 'too_new', player: { username: 'Mossback', displayName: 'Mossback' }, minDays: 30 })
    w = await mountView()
    expect(w.text()).toContain('Mossback needs a little more history')
  })
})
