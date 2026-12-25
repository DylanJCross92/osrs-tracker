<template>
  <div class="cbg-page">
    <form class="cbg-form" novalidate @submit.prevent="submit">
      <!-- 1. What it is, who plays and when -->
      <section class="cbg-sec">
        <h2 class="cbg-h"><i class="cbg-n" aria-hidden="true">1</i>Basics</h2>
        <div class="cbg-basics">
          <label class="cmt-field cbg-wide">
            <span>Title <small>{{ form.title.length }}/60</small></span>
            <input v-model="form.title" type="text" maxlength="60" autocomplete="off" data-1p-ignore />
          </label>

          <div class="cbg-field">
            <span class="cbg-lab">Played by</span>
            <div class="cbg-seg" role="radiogroup" aria-label="Teams or solo">
              <button type="button" class="cmt-pill" :class="{ on: form.mode === 'team' }" role="radio" :aria-checked="form.mode === 'team'" @click="form.mode = 'team'">Teams</button>
              <button type="button" class="cmt-pill" :class="{ on: form.mode === 'solo' }" role="radio" :aria-checked="form.mode === 'solo'" @click="form.mode = 'solo'">Everyone solo</button>
            </div>
          </div>

          <div class="cbg-field">
            <span class="cbg-lab">Starts <button type="button" class="cbg-link" @click="setStartNow(form)">Right now</button></span>
            <div class="cmt-when">
              <input v-model="form.startDate" type="date" :min="today" aria-label="Start date" />
              <input v-model="form.startTime" type="time" step="900" aria-label="Start time" />
            </div>
          </div>

          <div class="cbg-field">
            <span class="cbg-lab">Board size</span>
            <div class="cbg-seg" role="radiogroup" aria-label="Board size">
              <button v-for="n in BOARD_SIZES" :key="n" type="button" class="cmt-pill" :class="{ on: form.size === n }" role="radio" :aria-checked="form.size === n" @click="setSize(n)">{{ n }}×{{ n }}</button>
            </div>
          </div>

          <div class="cbg-field">
            <span class="cbg-lab">
              Ends
              <span class="cbg-quick" role="group" aria-label="Set the end from the start">
                <button v-for="l in LENGTHS" :key="l.key" type="button" class="cbg-link" @click="applyLength(form, l.ms)">{{ l.label }}</button>
              </span>
            </span>
            <div class="cmt-when">
              <input v-model="form.endDate" type="date" :min="form.startDate || today" aria-label="End date" />
              <input v-model="form.endTime" type="time" step="900" aria-label="End time" />
            </div>
          </div>
          <p class="cmt-zone cbg-wide">Times are in your time zone ({{ zone }}).</p>
        </div>
      </section>

      <!-- 2. The board, with the tile being edited beside it -->
      <section class="cbg-sec">
        <h2 class="cbg-h"><i class="cbg-n" aria-hidden="true">2</i>Board <small>{{ readyCount }} of {{ neededCount }} tiles ready</small></h2>
        <!-- Ready-made boards: pick a kind and a difficulty, then fill the board in -->
        <div class="cbg-preset">
          <div class="cbg-field cbg-preset-pick">
            <span class="cbg-lab">Start from a preset</span>
            <SiteSelect v-model="theme" :options="THEME_OPTIONS" aria-label="Kind of board" align="left" />
          </div>
          <div class="cbg-field">
            <span class="cbg-lab">Difficulty</span>
            <div class="cbg-seg" role="radiogroup" aria-label="Difficulty">
              <button v-for="d in DIFFICULTIES" :key="d.key" type="button" class="cmt-pill" :class="{ on: difficulty === d.key }" role="radio" :aria-checked="difficulty === d.key" :title="d.note" @click="difficulty = d.key">{{ d.label }}</button>
            </div>
          </div>
          <button type="button" class="btn btn-primary cbg-fill" @click="fillPreset">{{ readyCount ? 'Replace the board' : 'Fill the board' }}</button>
          <p class="cbg-hint">{{ themeNote }}</p>
        </div>
        <div class="cbg-build">
          <div class="cbg-boardwrap">
            <div class="cbg-tools">
              <button type="button" class="cmt-pill is-small" @click="clearBoard">Clear</button>
              <label v-if="centre >= 0" class="cbg-check"><input v-model="form.freeCentre" type="checkbox" /> Free center square</label>
            </div>
            <div class="cbg-board cbg-setup" :style="{ '--n': form.size }" role="group" aria-label="Board">
              <button
                v-for="(t, i) in form.tiles"
                :key="i"
                type="button"
                class="cbg-cell"
                :class="{ on: i === selected, free: isFree(i), empty: !isFree(i) && !tileReady(t) }"
                :aria-label="`Tile ${i + 1}: ${isFree(i) ? 'free square' : tileTitle(t) || 'empty'}`"
                :aria-pressed="i === selected"
                @click="pick(i)"
              >
                <img v-if="tileIcon(t) && !isFree(i)" :src="tileIcon(t)" alt="" width="28" height="28" />
                <span>{{ isFree(i) ? 'Free' : tileTitle(t) || '+' }}</span>
              </button>
            </div>
          </div>

          <div ref="editor" class="cbg-edit">
            <template v-if="current && !isFree(selected)">
              <div class="cbg-preview">
                <span class="cbg-preview-ico" aria-hidden="true"><img v-if="tileIcon(current)" :src="tileIcon(current)" alt="" width="32" height="32" /><b v-else>{{ selected + 1 }}</b></span>
                <div>
                  <p class="cbg-edit-head">Tile {{ selected + 1 }} of {{ form.tiles.length }}</p>
                  <p class="cbg-preview-text" :class="{ 'is-empty': !tileTitle(current) }">{{ tileTitle(current) || 'Not set up yet' }}</p>
                </div>
              </div>
              <div class="cbg-field">
                <span class="cbg-lab">Counts</span>
                <div class="cbg-seg" role="radiogroup" aria-label="Kind of tile">
                  <button v-for="k in KINDS" :key="k.key" type="button" class="cmt-pill" :class="{ on: current.kind === k.key }" role="radio" :aria-checked="current.kind === k.key" :title="k.label" @click="setKind(k.key)">{{ k.short }}</button>
                </div>
              </div>
              <ClanActivityPicker v-if="current.kind === 'activity'" :model-value="current.name" @update:model-value="(v) => (current.name = v)" />
              <label v-else-if="current.kind === 'skill_xp' || current.kind === 'skill_level'" class="cmt-field">
                <span>Skill</span>
                <select v-model="current.name"><option value="" disabled>Choose a skill</option><option v-for="s in SKILLS" :key="s" :value="s">{{ s }}</option></select>
              </label>
              <label v-if="current.kind !== 'manual'" class="cmt-field">
                <span>{{ targetLabel }}</span>
                <input :value="targetText" type="text" inputmode="decimal" maxlength="16" :placeholder="current.kind === 'skill_level' ? '90' : '500,000 or 500k'" autocomplete="off" data-1p-ignore @input="onTarget" @blur="syncTarget" />
              </label>
              <label v-else class="cmt-field">
                <span>What to do <small>{{ current.note.length }}/80</small></span>
                <input v-model="current.note" type="text" maxlength="80" placeholder="Get a Zulrah pet" autocomplete="off" data-1p-ignore />
              </label>
              <p class="clan-note">{{ kindNote }}</p>
              <button v-if="nextEmpty !== null" type="button" class="btn btn-ghost cbg-next" @click="pick(nextEmpty)">Next empty tile →</button>
              <p v-else-if="tileReady(current)" class="cbg-done">Every tile is filled in.</p>
            </template>
            <template v-else>
              <p class="cbg-edit-head">Free square</p>
              <p class="clan-note">The center is a free square, so every team starts with it done. Pick any other tile to set it up, or turn the free square off.</p>
              <button v-if="nextEmpty !== null" type="button" class="btn btn-ghost cbg-next" @click="pick(nextEmpty)">Go to the first empty tile →</button>
            </template>
          </div>
        </div>
      </section>

      <!-- 3. Teams, or a note that everyone plays alone -->
      <section v-if="form.mode === 'team'" class="cbg-sec">
        <h2 class="cbg-h"><i class="cbg-n" aria-hidden="true">3</i>Teams</h2>
        <div class="cbg-teamwrap">
          <div class="cbg-teamside">
            <div class="cbg-field">
              <span class="cbg-lab">How many teams <button type="button" class="cbg-link" @click="splitEvenly">Split members evenly</button></span>
              <div class="cbg-seg" role="radiogroup" aria-label="Number of teams">
                <button v-for="n in [2, 3, 4, 5, 6]" :key="n" type="button" class="cmt-pill" :class="{ on: form.teams.length === n }" role="radio" :aria-checked="form.teams.length === n" @click="setTeamCount(n)">{{ n }}</button>
              </div>
            </div>
            <div class="cbg-teams">
              <label v-for="(t, i) in form.teams" :key="i" class="cbg-team">
                <i :style="{ background: COLOURS[i % COLOURS.length] }" aria-hidden="true" />
                <input v-model="t.name" type="text" maxlength="24" :aria-label="`Team ${i + 1} name`" autocomplete="off" data-1p-ignore />
                <small>{{ t.players.length }} {{ t.players.length === 1 ? 'player' : 'players' }}</small>
              </label>
            </div>
          </div>
          <div class="cbg-memberside">
            <span class="cbg-lab">Who plays on which team</span>
            <input v-model="filter" class="cbg-filter" type="search" placeholder="Find a member" aria-label="Find a member" autocomplete="off" data-1p-ignore />
            <ul class="cbg-members">
              <li v-for="m in shownMembers" :key="m.username">
                <span>{{ m.displayName }}</span>
                <select :value="teamOf(m.username)" :aria-label="`Team for ${m.displayName}`" @change="(e) => putOnTeam(m.username, e.target.value)">
                  <option value="-1">Not playing</option>
                  <option v-for="(t, i) in form.teams" :key="i" :value="i">{{ t.name || `Team ${i + 1}` }}</option>
                </select>
              </li>
              <li v-if="!shownMembers.length" class="cbg-none">Nobody matches "{{ filter }}".</li>
            </ul>
          </div>
        </div>
      </section>
      <p v-else class="clan-note">Everyone in the clan gets a card of their own. The first to fill the board wins, otherwise whoever has the most tiles at the end.</p>

      <p class="clan-note">Tiles count from each player's hiscores at the start, so what they did before does not. The hiscores update when someone logs out, so tiles can land up to an hour late.</p>

      <!-- Where it stands, and the button -->
      <div class="cbg-bar">
        <p class="cbg-bar-text">{{ summary }}</p>
        <p v-if="error" class="auth-error cbg-bar-error" role="alert">{{ error }}</p>
        <div class="cmt-actions">
          <button class="btn btn-ghost" type="button" @click="$emit('cancel')">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="busy">{{ busy ? 'Starting…' : 'Start the bingo' }}</button>
        </div>
      </div>
    </form>
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { track } from '@/utils/analytics'
import ClanActivityPicker from '@/components/clans/ClanActivityPicker.vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { BOARD_SIZES, DEFAULT_TARGET, KINDS, SKILLS, TEAM_COLOURS, balancedSplit, blankBoard, buildBingoBody, centreOf, teamName, tileIcon, tileReady, tileTitle } from '@/utils/bingoBoard'
import { DIFFICULTIES, THEMES, presetBoard } from '@/utils/bingoPresets'
import { LENGTHS, applyLength, blankForm, setStartNow, toDateInput } from '@/utils/competitionForm'

const props = defineProps({ clan: { type: Object, required: true }, members: { type: Array, default: () => [] } })
const emit = defineEmits(['cancel', 'created'])

const COLOURS = TEAM_COLOURS
const dates = blankForm()
const form = reactive({
  title: `${props.clan.name} bingo`.slice(0, 60),
  mode: 'team',
  size: 5,
  freeCentre: true,
  tiles: blankBoard(5),
  teams: [{ name: teamName(0), players: [] }, { name: teamName(1), players: [] }],
  startDate: dates.startDate,
  startTime: dates.startTime,
  endDate: dates.endDate,
  endTime: dates.endTime,
})
const today = toDateInput(new Date())
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'your local time'
const selected = ref(0)
const editor = ref(null)
const isFree = (i) => i === centre.value && form.freeCentre
// On a narrow screen the editor sits under the board, so picking a tile brings it into view.
async function pick(i) {
  selected.value = i
  if (typeof window !== 'undefined' && window.innerWidth < 900) {
    await nextTick()
    editor.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }
}
const summary = computed(() => {
  const parts = [`${readyCount.value} of ${neededCount.value} tiles ready`]
  parts.push(form.mode === 'solo' ? 'everyone solo' : `${form.teams.length} teams`)
  return parts.join(' · ')
})
const readyCount = computed(() => form.tiles.filter((t, i) => !isFree(i) && tileReady(t)).length)
const neededCount = computed(() => form.tiles.length - (centre.value >= 0 && form.freeCentre ? 1 : 0))
// The next tile after this one that still needs filling in (wrapping round), or null once the board is complete.
const nextEmpty = computed(() => {
  const n = form.tiles.length
  for (let step = 1; step <= n; step++) {
    const i = (selected.value + step) % n
    if (!isFree(i) && !tileReady(form.tiles[i])) return i
  }
  return null
})
const current = computed(() => form.tiles[selected.value])
const centre = computed(() => centreOf(form.size))

function setSize(n) {
  if (n === form.size) return
  // Tiles already filled in stay where they are as far as the new board allows.
  const next = blankBoard(n)
  form.tiles.slice(0, n * n).forEach((t, i) => (next[i] = t))
  form.tiles = next
  form.size = n
  selected.value = 0
}
// The number shows with commas (500,000) and takes shorthand: 50k, 1.5m, 1b. The tile keeps the plain number.
const MULT = { k: 1e3, m: 1e6, b: 1e9 }
const withCommas = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-US'))
const targetText = ref('')
const syncTarget = () => (targetText.value = withCommas(current.value?.target))
watch([selected, () => form.tiles, () => current.value?.kind], syncTarget, { immediate: true })
function onTarget(e) {
  const el = e.target
  const raw = el.value.replace(/[,\s]/g, '')
  const m = raw.match(/^(\d*\.?\d*)([kmb])?$/i)
  const set = (text) => {
    targetText.value = text
    el.value = text
  }
  if (!m) return set(withCommas(current.value.target)) // any other character is ignored
  const [, num, suffix] = m
  if (num === '' || num === '.') {
    current.value.target = ''
    return set(raw.replace(/[kmb]/gi, ''))
  }
  if (suffix) {
    const n = Math.min(Math.round(parseFloat(num) * MULT[suffix.toLowerCase()]), 9e12)
    current.value.target = String(n)
    return set(withCommas(n))
  }
  if (num.includes('.')) {
    // Part way through typing 1.5m: keep what is there until the letter comes.
    current.value.target = String(Math.round(parseFloat(num)))
    return set(raw)
  }
  const caret = el.selectionStart ?? el.value.length
  const digitsBeforeCaret = el.value.slice(0, caret).replace(/\D/g, '').length
  const digits = num.replace(/^0+(?=\d)/, '')
  current.value.target = digits
  const shown = withCommas(digits)
  set(shown)
  // Put the cursor back after the same digit, now that commas have moved.
  let seen = 0
  let pos = 0
  while (pos < shown.length && seen < digitsBeforeCaret) if (/\d/.test(shown[pos++])) seen++
  el.setSelectionRange?.(pos, pos)
}
const THEME_OPTIONS = THEMES.map((t) => ({ value: t.key, label: t.label }))
const theme = ref('mixed')
const difficulty = ref('medium')
const themeNote = computed(() => `${THEMES.find((t) => t.key === theme.value)?.note || ''} You can change any tile afterwards.`)
function fillPreset() {
  form.tiles = presetBoard({ theme: theme.value, difficulty: difficulty.value, size: form.size })
  selected.value = 0
}
const clearBoard = () => {
  form.tiles = blankBoard(form.size)
  selected.value = 0
}
function setKind(kind) {
  const t = current.value
  if (t.kind === kind) return
  t.kind = kind
  t.name = ''
  t.target = DEFAULT_TARGET[kind] ?? ''
}
const targetLabel = computed(() => ({ activity: 'Kills or score needed', skill_xp: 'XP to gain', skill_level: 'Level to reach (2 to 99)' })[current.value.kind])
const kindNote = computed(() =>
  current.value.kind === 'manual'
    ? 'A leader ticks this one by hand when it is done, because drops, pets and quests are not in the hiscores.'
    : current.value.kind === 'skill_level'
      ? 'Counts when any teammate reaches the level during the bingo. Someone already at that level at the start does not count.'
      : 'Counted from the hiscores. Teammates add up.',
)

// --- teams ---
const sorted = computed(() => [...props.members].sort((a, b) => a.displayName.localeCompare(b.displayName)))
const filter = ref('')
const shownMembers = computed(() => {
  const q = filter.value.trim().toLowerCase()
  return q ? sorted.value.filter((m) => m.displayName.toLowerCase().includes(q)) : sorted.value
})
const teamOf = (username) => form.teams.findIndex((t) => t.players.includes(username))
function putOnTeam(username, value) {
  for (const t of form.teams) t.players = t.players.filter((p) => p !== username)
  const i = Number(value)
  if (i >= 0 && form.teams[i]) form.teams[i].players.push(username)
}
function setTeamCount(n) {
  while (form.teams.length < n) form.teams.push({ name: teamName(form.teams.length), players: [] })
  while (form.teams.length > n) form.teams.pop()
}
function splitEvenly() {
  const dealt = balancedSplit(props.members.map((m) => ({ username: m.username, level: m.overallLevel })), form.teams.length)
  form.teams.forEach((t, i) => (t.players = dealt[i].map((p) => p.username)))
}

const busy = ref(false)
const error = ref('')
async function submit() {
  if (busy.value) return
  const built = buildBingoBody(form)
  if (!built.ok) {
    error.value = built.error
    return
  }
  busy.value = true
  error.value = ''
  try {
    const event = await clansApi.createBingo(props.clan.slug, built.body)
    track('bingo_create', { mode: form.mode, size: form.size })
    emit('created', event)
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}

</script>
