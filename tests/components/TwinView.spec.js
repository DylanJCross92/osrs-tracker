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
  it('says plainly that a match with no history was made from current stats', async () => {
    own.value = 'Mossback'
    get.mockResolvedValue(answer({ basis: 'stats', match: { score: 71, tier: { key: 'cousins', label: 'Distant cousins' }, lag: 0, marks: 0, span: 0, pool: 40 }, confidence: { level: 'stats', marks: 0, span: 0, pool: 40 }, rows: [], chart: { a: [], b: [] }, peek: null, showdown: null, likeness: 70, others: [{ username: 'Ashen_Pike', displayName: 'Ashen_Pike', score: 55, lag: null }] }))
    const w = await mountView()
    expect(w.text()).toContain('Matched on your current stats, not your history: 39 players compared')
    expect(w.text()).toContain('closest build to you')
    expect(w.text()).toContain('55% alike')
    expect(w.text()).not.toContain('Same pace, different style')
    expect(w.text()).not.toContain('The race')
    expect(w.find('.race-stub').exists()).toBe(false)
  })

  it('plays the scanning show when finding a twin, but goes straight to a pair or a kind of match', async () => {
    seenTwins.clear()
    get.mockResolvedValue(answer())
    expect((await mountView()).find('.scan-stub').exists()).toBe(true)
    seenTwins.clear()
    route.query = { with: 'Crag_Hollow' }
    expect((await mountView()).find('.scan-stub').exists()).toBe(false)
    seenTwins.clear()
    route.query = { kind: 'evil' }
    get.mockResolvedValue(answer({ kind: 'evil', likeness: 12 }))
    const w = await mountView()
    expect(w.find('.scan-stub').exists()).toBe(false)
    expect(w.find('.tm').exists()).toBe(true)
  })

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
    expect(w.text()).toContain('this is the best fit for how you grew and what you train')
    expect(w.text()).toContain('Identical twins')
    expect(w.text()).toContain('The Lumberjack Twins')
    expect(w.text()).not.toContain('Now find yours')
    expect(w.text()).toContain('Think a friend is more like you?')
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
        kinds: [{ kind: 'archetype', label: 'Another Rooftop Resident', username: 'Reed_Cutter', displayName: 'Reed_Cutter', note: '70% curve match' }],
      }),
    )
    const w = await mountView()
    const round = w.findAll('.tm-sec').find((s) => s.text().includes('Same kind of player?'))
    expect(round.text()).toContain('Skiller')
    expect(round.text()).toContain('Fighter')
    expect(round.text()).toContain('8% of XP in combat')
    expect(round.get('.tm-first').text()).toBe('Both got their first 99 in Fishing.')
    expect(w.text()).toContain('Another Rooftop Resident')
    expect(w.text()).toContain('Reed_Cutter')
  })

  it('opens one share window from the top and from the picture, with the three sizes and the link', async () => {
    get.mockResolvedValue(answer({ kinds: [{ kind: 'evil', label: 'Evil twin', username: 'Zezima', displayName: 'Zezima', note: '7% alike' }] }))
    const w = await mountView()
    expect(document.body.querySelector('.wrs')).toBeNull()
    await w.get('.tw-actions .btn').trigger('click')
    const modal = document.body.querySelector('.wrs')
    expect(modal).not.toBeNull()
    expect(modal.textContent).toContain('Share this match')
    for (const size of ['Post', 'Square', 'Story']) expect(modal.textContent).toContain(size)
    expect(modal.textContent).toContain('Copy link')
    modal.querySelector('.wrs-close').click()
    await flushPromises()
    expect(document.body.querySelector('.wrs')).toBeNull()
    await w.get('.tm-card-btn').trigger('click')
    expect(document.body.querySelector('.wrs')).not.toBeNull()
  })

  it('says when the prophecy is about another close match, not the twin on the page', async () => {
    get.mockResolvedValue(answer({ peek: { who: { username: 'Ashen_Pike', displayName: 'Ashen_Pike' }, aheadDays: 12, other: true, items: [{ title: '99 Fletching', inDays: 3 }] } }))
    const w = await mountView()
    const sec = w.findAll('.tm-sec').find((x) => x.text().includes('Gielinor Prophecy'))
    expect(sec.text()).toContain('Another close match, Ashen_Pike, is')
  })

  it('says so when the twin matches by pace but plays a different way', async () => {
    get.mockResolvedValue(answer({ likeness: 12 }))
    const w = await mountView()
    expect(w.text()).toContain('Same pace, different style: your skill mixes overlap by 12%')
    get.mockResolvedValue(answer({ likeness: 80 }))
    expect((await mountView()).text()).not.toContain('Same pace, different style')
  })

  it('shows the other ways to match as their own tiles, each saying what kind it is', async () => {
    get.mockResolvedValue(answer({ kinds: [{ kind: 'skill', label: 'Skill twin', username: 'Lynx', displayName: 'Lynx', note: '66% the same skill mix' }, { kind: 'evil', label: 'Evil twin', username: 'Zezima', displayName: 'Zezima', note: '7% alike' }] }))
    const w = await mountView()
    const tiles = w.findAll('.tm-kinds li')
    expect(tiles).toHaveLength(2)
    expect(tiles[1].classes()).toContain('is-evil')
    expect(tiles[1].text()).toContain('Evil twin')
    expect(tiles[1].text()).toContain('Zezima')
  })

  it('shows a round for each thing there is to show, and leaves out the ones with nothing in them', async () => {
    get.mockResolvedValue(answer())
    let w = await mountView()
    expect(w.findAll('.tm-sec h2').map((h) => h.text())).toEqual(['The race', 'The Gielinor Prophecy', 'Same moves, same order', 'Same shape, different road', 'Show it off'])
    get.mockResolvedValue(answer({ rows: [], peek: null }))
    w = await mountView()
    expect(w.findAll('.tm-sec h2').map((h) => h.text())).toEqual(['The race', 'Same shape, different road', 'Show it off'])
  })

  it('holds a scored showdown, leaving out a round with too little history', async () => {
    get.mockResolvedValue(
      answer({
        showdown: {
          scored: 3,
          score: { a: 2, b: 1 },
          winner: 'a',
          rounds: [
            { key: 'first99', title: 'Fastest first 99', a: 200, b: 260, winner: 'a', unit: 'days' },
            { key: 'tenm', title: 'Fastest to 10m XP', a: null, b: 90, winner: null, unit: 'days', why: 'One of them was past 10m when we first saw them.' },
            { key: 'balance', title: 'Most balanced skills', a: 80, b: 85.5, winner: 'b', unit: 'percent' },
            { key: 'bigday', title: 'Biggest XP day', a: 4_000_000, b: 3_000_000, winner: 'a', unit: 'xp' },
          ],
        },
      }),
    )
    own.value = 'Mossback'
    const w = await mountView()
    const sd = w.findAll('.tm-sec').find((x) => x.text().includes('Who wins?'))
    expect(sd.findAll('.tm-sd li')).toHaveLength(4)
    expect(sd.text()).toContain('One of them was past 10m')
    expect(sd.get('.tm-score').text()).toBe('You 2 – 1 Crag_Hollow')
    expect(sd.text()).toContain('You take it 2 to 1. Same journey, different strengths.')
  })

  it('shows personalities with their evidence, the confidence of the match and a way to follow the twin', async () => {
    get.mockResolvedValue(
      answer({
        style: {
          a: { key: 'allrounder', label: 'All-rounder', combatPct: 30, archetype: { key: 'agility', label: 'The Rooftop Resident', blurb: 'Apparently, running in circles is a lifestyle.', evidence: 'Agility is 27% of all XP' } },
          b: { key: 'fighter', label: 'Fighter', combatPct: 60, archetype: { key: 'slayer', label: 'The Slayer Addict', blurb: 'One more task.', evidence: 'Slayer is 20% of all XP' } },
        },
        confidence: { level: 'thin', marks: 6, span: 100, pool: 40 },
        follow: { who: { username: 'Ashen_Pike', displayName: 'Ashen_Pike' }, goals: [{ skill: 'Fletching', currentXp: 5_000_000, targetXp: 13_034_431 }] },
      }),
    )
    const w = await mountView()
    expect(w.text()).toContain('The Rooftop Resident')
    expect(w.text()).toContain('Agility is 27% of all XP')
    expect(w.get('.tm-conf').text()).toContain('Not enough history for a reliable match')
    expect(w.text()).toContain("Follow Ashen_Pike's path")
  })

  it('names the kind of match for a skill twin and shows the skill mix instead of the curve match', async () => {
    route.query = { with: 'Crag_Hollow', kind: 'skill' }
    get.mockResolvedValue(answer({ kind: 'skill', asked: true, likeness: 88 }))
    const w = await mountView()
    expect(get).toHaveBeenCalledWith('Mossback', 'Crag_Hollow', 'skill')
    expect(w.get('h1').text()).toBe("Crag_Hollow is Mossback's skill twin")
    expect(w.text()).toContain('88% of the skill mix is the same')
    expect(w.find('.tm-ladder').exists()).toBe(false)
    expect(w.find('.tm-conf').exists()).toBe(false)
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
    expect(get).toHaveBeenCalledWith('Mossback', 'Crag_Hollow', '')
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
