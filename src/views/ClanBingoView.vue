<template>
  <div class="clan cbg">
    <PageSkeleton v-if="loading" kind="bingo" />

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Bingo not found</h1>
      <p>That bingo does not exist, or the link is wrong.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clans' }">See clans</RouterLink>
    </section>

    <template v-else-if="data">
      <header class="cbg-head">
        <RouterLink class="cmt-clan" :to="{ name: 'clan', params: { slug: ev.clan.slug }, query: { tab: 'competitions' } }">← {{ ev.clan.name }}</RouterLink>
        <div class="cbg-title">
          <h1>{{ ev.title }}</h1>
          <span class="cmt-pill-status" :class="`is-${ev.status}`"><i aria-hidden="true" />{{ statusLabel }}</span>
        </div>
        <p class="cbg-sub">
          <span class="cmt-tag">{{ ev.mode === 'solo' ? 'Everyone solo' : `${data.teams.length} teams` }}</span>
          <span class="cmt-tag">{{ ev.size }}×{{ ev.size }} board</span>
          <span class="cbg-clock" :class="{ 'is-live': ev.status === 'running' }">{{ clockText(ev, now) }}</span>
          <button v-if="data.viewer.canManage && isOpen" class="btn btn-ghost cbg-cancel" type="button" :disabled="busy" @click="cancel" @blur="confirming = false">{{ confirming ? 'Press again to cancel' : 'Cancel bingo' }}</button>
        </p>
      </header>

      <p v-if="ev.status === 'finished' && data.winner" class="cbg-win">
        <span :style="{ '--team': winnerColour }" class="cbg-dot" aria-hidden="true" />
        <b>{{ data.winner.name }}</b> won with {{ data.winner.blackout ? 'a full board' : `${data.winner.tiles} of ${total} tiles` }}.
      </p>
      <p v-else-if="ev.status === 'finished'" class="cbg-win is-none">Nobody completed a tile, so there is no winner.</p>
      <p v-else-if="ev.status === 'cancelled'" class="cbg-win is-none">This bingo was cancelled.</p>
      <p v-else-if="ev.status === 'running'" class="clan-note">Tiles are counted from the hiscores about every hour, so one can land a little after it happens.</p>

      <div class="cbg-main">
        <div class="cbg-left">
          <div v-if="data.teams.length > 1" class="cbg-tabs" role="tablist" aria-label="Which team's board">
            <button type="button" class="cbg-tab" :class="{ on: teamId === null }" role="tab" :aria-selected="teamId === null" @click="teamId = null">All teams</button>
            <button v-for="t in data.teams.slice(0, 24)" :key="t.id" type="button" class="cbg-tab" :class="{ on: teamId === t.id }" role="tab" :aria-selected="teamId === t.id" @click="teamId = t.id">
              <i :style="{ '--team': t.colour }" class="cbg-dot" aria-hidden="true" />{{ t.name }}
            </button>
          </div>

          <ol class="cbg-board" :class="{ 'is-dim': tileOpen }" :style="{ '--n': ev.size }" aria-label="Bingo board">
            <li v-for="tile in data.tiles" :key="tile.id">
              <button type="button" class="cbg-tile" :class="{ on: openTile === tile.id, done: doneForView(tile), free: tile.kind === 'free' }" :style="{ '--team': viewColour(tile) }" :aria-label="tileLabel(tile)" @click="pickTile(tile, $event)">
                <img v-if="tileIcon(tile)" :src="tileIcon(tile)" alt="" width="24" height="24" />
                <span class="cbg-tile-text">{{ tile.kind === 'free' ? 'Free' : tileTitle(tile) }}</span>
                <span v-if="teamId !== null && tile.kind !== 'free'" class="cbg-tile-prog">
                  <template v-if="myProgress(tile)?.done">✓</template>
                  <template v-else-if="tile.kind === 'manual'">Not yet</template>
                  <template v-else-if="tile.kind === 'skill_level'">{{ (myProgress(tile)?.progress || 0) > 0 ? '✓' : 'Not yet' }}</template>
                  <template v-else>{{ progressText(myProgress(tile)) }}</template>
                </span>
                <span v-else-if="tile.kind !== 'free'" class="cbg-dots" aria-hidden="true"><i v-for="t in doneTeams(tile).slice(0, 6)" :key="t.id" :style="{ '--team': t.colour }" class="cbg-dot" /></span>
              </button>
            </li>
          </ol>

          <!-- Click a tile: what it is, and how every team is getting on -->
          <BingoTilePop v-if="tileOpen" :key="tileOpen.id" v-model:proof="proof" :tile="tileOpen" :teams="data.teams" :anchor="anchor" :can-tick="canTick" :busy="busy" :error="error" @close="closeTile" @tick="(t) => tick(tileOpen, t)" @untick="(t) => untick(tileOpen, t)" />
        </div>

        <aside class="cbg-side">
          <section class="cl-sec" aria-labelledby="cbg-stand-h">
            <header class="cl-sec-head"><h2 id="cbg-stand-h" class="sec-title">{{ ev.status === 'finished' ? 'Final standings' : 'Standings' }}</h2></header>
            <ol class="cbg-stand">
              <li v-for="t in data.teams.slice(0, 30)" :key="t.id">
                <span class="cn-rank" :class="{ gold: t.rank === 1 && t.tiles > 0 }" aria-hidden="true">{{ t.rank }}</span>
                <span class="cbg-stand-main">
                  <span class="cbg-stand-name"><i :style="{ '--team': t.colour }" class="cbg-dot" aria-hidden="true" />{{ t.name }}<span v-if="t.blackout" class="clan-chip">Full board</span></span>
                  <span class="cn-bar" aria-hidden="true"><i :style="{ width: `${Math.max((t.tiles / total) * 100, t.tiles ? 3 : 0)}%`, background: t.colour }" /></span>
                  <small v-if="ev.mode === 'team'">{{ t.members.map((m) => m.displayName).join(', ') || 'No players' }}</small>
                  <small v-if="t.members.some((m) => m.pending)" class="cbg-wait">Waiting for starting numbers</small>
                </span>
                <b class="cn-gain">{{ t.tiles }}<small> / {{ total }}</small></b>
              </li>
            </ol>
            <p v-if="data.teams.length > 30" class="clan-note">Showing the top 30 of {{ data.teams.length }}.</p>
          </section>

          <!-- Leaders can move players between teams, or add a clan member who was left out -->
          <section v-if="canMove" class="cl-sec" aria-labelledby="cbg-move-h">
            <header class="cl-sec-head"><h2 id="cbg-move-h" class="sec-title">Players</h2></header>
            <ul class="cbg-move">
              <li v-for="m in allPlayers" :key="m.username">
                <span>{{ m.displayName }}</span>
                <select :value="m.teamId ?? ''" :aria-label="`Team for ${m.displayName}`" :disabled="busy" @change="(e) => movePlayer(m, e.target.value)">
                  <option v-if="m.teamId == null" value="" disabled>Not playing</option>
                  <option v-for="t in data.teams" :key="t.id" :value="t.id">{{ t.name }}</option>
                  <option v-if="m.teamId != null" value="none">Take off the bingo</option>
                </select>
              </li>
            </ul>
            <p class="clan-note">Someone added once the bingo has started is counted from that moment.</p>
          </section>
        </aside>
      </div>
      <!-- A leaderboard by team for this game, each opening to who did what -->
      <section v-if="ev.status !== 'scheduled'" class="cbg-bt" aria-labelledby="cbg-bt-h">
        <header class="cl-sec-head"><h2 id="cbg-bt-h" class="sec-title">Team breakdown</h2></header>
        <p class="clan-note">What each team has added toward the board so far, and who did it. Counted from the hiscores, about every hour.</p>
        <div class="cbg-bt-cols" aria-hidden="true"><span>Team</span><span>Tiles</span><span>XP</span><span>Kills</span><span>Levels</span></div>
        <ol class="cbg-bt-list">
          <li v-for="t in breakdown.slice(0, 30)" :key="t.id" class="cbg-bt-team" :class="{ on: isTeamOpen(t) }" :style="{ '--team': t.colour }">
            <button type="button" class="cbg-bt-row" :aria-expanded="isTeamOpen(t)" @click="toggleTeam(t)">
              <span class="cbg-bt-name"><span class="cn-rank" :class="{ gold: t.rank === 1 && t.tiles > 0 }" aria-hidden="true">{{ t.rank }}</span><i class="cbg-dot" aria-hidden="true" /><b>{{ t.name }}</b><span v-if="t.blackout" class="clan-chip">Full board</span></span>
              <span class="cbg-bt-num" data-label="Tiles"><b>{{ t.tiles }}</b><small> / {{ total }}</small></span>
              <span class="cbg-bt-num" data-label="XP">{{ t.xp ? formatXp(t.xp) : '-' }}</span>
              <span class="cbg-bt-num" data-label="Kills">{{ t.kills ? t.kills.toLocaleString('en-US') : '-' }}</span>
              <span class="cbg-bt-num" data-label="Levels">{{ t.levels || '-' }}</span>
              <svg class="cbg-bt-caret" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <ul v-if="isTeamOpen(t)" class="cbg-bt-players">
              <li v-for="m in t.players" :key="m.username">
                <span class="cbg-bt-pname">{{ m.displayName }}</span>
                <template v-if="m.stats">
                  <span class="cbg-bt-num" data-label="XP">{{ m.stats.xp ? formatXp(m.stats.xp) : '-' }}</span>
                  <span class="cbg-bt-num" data-label="Kills">{{ m.stats.kills ? m.stats.kills.toLocaleString('en-US') : '-' }}</span>
                  <span class="cbg-bt-num" data-label="Levels">{{ m.stats.levels || '-' }}</span>
                  <span v-if="m.chips.length" class="cbg-bt-chips"><span v-for="c in m.chips" :key="c" class="cbg-bt-chip">{{ c }}</span></span>
                </template>
                <span v-else class="cbg-bt-wait">Waiting for starting numbers</span>
              </li>
              <li v-if="!t.players.length" class="cbg-bt-wait">No players on this team.</li>
            </ul>
          </li>
        </ol>
        <p v-if="data.teams.length > 30" class="clan-note">Showing the top 30 of {{ data.teams.length }}.</p>
      </section>
      <p class="clan-note cbg-maker">Want one for your own clan? <RouterLink to="/osrs-bingo">See how the OSRS bingo maker works</RouterLink>.</p>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import BingoTilePop from '@/components/clans/BingoTilePop.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import '@/assets/css/clan.css'
import '@/assets/css/competition.css'
import { progressText, tileIcon, tileTitle } from '@/utils/bingoBoard'
import { formatXp } from '@/utils/osrsSkills'
import { clockText } from '@/utils/competitionForm'
import { setPageMeta } from '@/utils/pageMeta'

const route = useRoute()
const data = ref(null)
const loading = ref(true)
const notFound = ref(false)
const teamId = ref(null)
const openTile = ref(null)
const anchor = ref(null)
const proof = ref('')
const busy = ref(false)
const error = ref('')
const confirming = ref(false)
const now = ref(Date.now())
const clanMembers = ref([])

const ev = computed(() => data.value.event)
const total = computed(() => ev.value.size * ev.value.size)
const isOpen = computed(() => ['scheduled', 'running'].includes(ev.value.status))
const canTick = computed(() => data.value.viewer.canManage && ev.value.status === 'running')
const canMove = computed(() => data.value.viewer.canManage && ev.value.mode === 'team' && isOpen.value)
const statusLabel = computed(() => ({ scheduled: 'Upcoming', running: 'Running', finished: 'Finished', cancelled: 'Cancelled' })[ev.value.status] || ev.value.status)
const winnerColour = computed(() => data.value.teams.find((t) => t.name === data.value.winner?.name)?.colour || '#e0b84a')
const tileOpen = computed(() => data.value?.tiles.find((t) => t.id === openTile.value) || null)

const myTeam = computed(() => data.value.teams.find((t) => t.id === teamId.value) || null)
const myProgress = (tile) => myTeam.value?.progress[tile.id]
const doneTeams = (tile) => data.value.teams.filter((t) => t.progress[tile.id]?.done)
const doneForView = (tile) => (teamId.value === null ? doneTeams(tile).length > 0 : Boolean(myProgress(tile)?.done))
// A tile wears the colour of the team being looked at, or of the team that finished it first in the all-teams view.
const viewColour = (tile) => {
  if (teamId.value !== null) return myTeam.value?.colour
  const first = [...doneTeams(tile)].sort((a, b) => String(a.progress[tile.id].doneAt || '').localeCompare(String(b.progress[tile.id].doneAt || '')))[0]
  return first?.colour
}
function pickTile(tile, e) {
  if (openTile.value === tile.id) return closeTile()
  openTile.value = tile.id
  anchor.value = e.currentTarget
  error.value = ''
}
function closeTile() {
  openTile.value = null
  anchor.value = null
}
// The leaderboard by team: what each team's players added toward the board, with the small print of which goals they moved.
const expanded = ref({})
const isTeamOpen = (t) => expanded.value[t.id] ?? (teamId.value === t.id || data.value.teams[0]?.id === t.id)
const toggleTeam = (t) => (expanded.value = { ...expanded.value, [t.id]: !isTeamOpen(t) })
const goalChips = (gains) => {
  const seen = new Set()
  const chips = []
  for (const [id, value] of Object.entries(gains || {})) {
    const tile = data.value.tiles.find((x) => x.id === Number(id))
    if (!tile) continue
    const chip = tile.kind === 'skill_xp' ? `${tile.name} ${formatXp(value)} XP` : tile.kind === 'skill_level' ? `Reached ${tile.target} ${tile.name}` : `${tile.name} ${Number(value).toLocaleString('en-US')}`
    if (!seen.has(chip.split(' ')[0] + tile.kind)) {
      seen.add(chip.split(' ')[0] + tile.kind)
      chips.push(chip)
    }
  }
  return chips
}
const breakdown = computed(() =>
  data.value.teams.map((t) => {
    const players = t.members
      .map((m) => ({ ...m, chips: goalChips(m.stats?.gains) }))
      .sort((a, b) => (b.stats?.xp || 0) + (b.stats?.kills || 0) * 50_000 - ((a.stats?.xp || 0) + (a.stats?.kills || 0) * 50_000) || a.displayName.localeCompare(b.displayName))
    const sum = (k) => players.reduce((n, m) => n + (m.stats?.[k] || 0), 0)
    return { ...t, players, xp: sum('xp'), kills: sum('kills'), levels: sum('levels') }
  }),
)
const tileLabel = (t) => (t.kind === 'free' ? 'Free square' : t.kind === 'manual' ? t.note : tileTitle(t))

// Everyone playing, with their team, plus clan members who are not (leaders only).
const allPlayers = computed(() => {
  const playing = data.value.teams.flatMap((t) => t.members.map((m) => ({ ...m, teamId: t.id })))
  const names = new Set(playing.map((m) => m.username))
  const others = clanMembers.value.filter((m) => !names.has(m.username.toLowerCase())).map((m) => ({ username: m.username.toLowerCase(), displayName: m.displayName, teamId: null }))
  return [...playing, ...others].sort((a, b) => a.displayName.localeCompare(b.displayName))
})

async function load(first = false) {
  try {
    data.value = await clansApi.bingo(route.params.slug, route.params.id)
    setPageMeta({ title: `${data.value.event.title}, ${data.value.event.clan.name} bingo`, description: `${data.value.event.title}: an OSRS bingo for ${data.value.event.clan.name} on TickGains. Follow the board, the teams and the standings.`, path: `/clans/${route.params.slug}/bingo/${route.params.id}`, noindex: true })
    if (first && data.value.viewer.canManage && data.value.event.mode === 'team') {
      clansApi.get(route.params.slug).then((v) => (clanMembers.value = v.members)).catch(() => {})
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound.value = true
    else if (first) notFound.value = true
  } finally {
    loading.value = false
  }
}

async function act(fn) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await fn()
    await load()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
const tick = (tile, team) => act(async () => { await clansApi.bingoTick(route.params.slug, ev.value.id, tile.id, team.id, proof.value); proof.value = '' })
const untick = (tile, team) => act(() => clansApi.bingoUntick(route.params.slug, ev.value.id, tile.id, team.id))
const movePlayer = (m, value) => act(() => clansApi.bingoPlayer(route.params.slug, ev.value.id, m.username, value === 'none' ? null : Number(value)))
async function cancel() {
  if (!confirming.value) {
    confirming.value = true
    return
  }
  await act(() => clansApi.bingoCancel(route.params.slug, ev.value.id))
  confirming.value = false
}

// The page keeps itself current while a bingo is going, and the countdown ticks.
let timer = null
let ticker = null
onMounted(() => {
  load(true)
  ticker = setInterval(() => (now.value = Date.now()), 30_000)
  timer = setInterval(() => {
    if (data.value && isOpen.value && !busy.value) load()
  }, 60_000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearInterval(ticker)
})
watch(() => route.params.id, () => {
  loading.value = true
  data.value = null
  load(true)
})
</script>
