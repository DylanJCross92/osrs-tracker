<template>
  <!-- What the clan has planned: its own events, and its competitions and bingos as they start and end. Times are in the reader's own zone. -->
  <section class="cl-sec ccal" aria-labelledby="ccal-h">
    <header class="cl-sec-head">
      <h2 id="ccal-h" class="sec-title">Calendar</h2>
      <div class="ccal-actions">
        <CopyButton class="btn btn-ghost" done-label="Link copied!" :action="copyFeed" title="Copy a link that Google Calendar, Apple Calendar or Outlook can subscribe to">Subscribe</CopyButton>
        <button v-if="canManage" class="btn btn-primary" type="button" @click="openForm()">Add an event</button>
      </div>
    </header>
    <p class="ccal-blurb">Everything the clan has planned, in your own time zone<template v-if="zone"> ({{ zone }})</template>. Competitions and bingos show up here by themselves.</p>

    <!-- Adding or changing an event (owner and moderators) is a window over the page -->
    <ClanCalendarEventModal v-if="form" :initial="form" :busy="busy" :error="error" @save="save" @close="closeForm" />

    <!-- Which days are shown: back and forward, today, and the view -->
    <div class="ccal-bar">
      <div class="ccal-when">
        <button class="btn btn-ghost ccal-today" type="button" :aria-current="isCurrent ? 'date' : undefined" @click="goToday">Today</button>
        <span class="ccal-steps">
          <button class="ccal-step" type="button" :aria-label="`Previous ${STEP_NAME[view]}`" @click="step(-1)">‹</button>
          <button class="ccal-step" type="button" :aria-label="`Next ${STEP_NAME[view]}`" @click="step(1)">›</button>
        </span>
        <h3 class="ccal-period">{{ title }}</h3>
      </div>
      <div class="cbg-tabs ccal-views" role="tablist" aria-label="Calendar view">
        <button v-for="v in VIEWS" :key="v.key" type="button" role="tab" class="cbg-tab" :class="{ on: view === v.key }" :aria-selected="view === v.key" @click="setView(v.key)">{{ v.label }}</button>
      </div>
    </div>

    <div v-if="!loaded" class="dash-sk" aria-busy="true" aria-label="Loading the calendar">
      <div class="ccal-sk"><span v-for="n in 35" :key="n" class="sk ccal-sk-day" /></div>
    </div>
    <template v-else>
      <!-- Month: every day of it, with what is on as small marks -->
      <ol v-if="view === 'month'" class="ccal-grid" :class="{ 'is-loading': loading }" aria-label="Days of the month">
        <li v-for="d in WEEKDAYS" :key="d" class="ccal-dow" aria-hidden="true">{{ d }}</li>
        <li v-for="c in grid.cells" :key="c.key" class="ccal-cell">
          <button
            type="button"
            class="ccal-day"
            :class="{ out: !c.inMonth, today: c.key === todayKey, on: c.key === selected, busy: (byDay.get(c.key) || []).length }"
            :aria-label="dayLabel(c)"
            :aria-pressed="c.key === selected"
            @click="pick(c.key)"
          >
            <span class="ccal-n">{{ c.day }}</span>
            <span v-if="(byDay.get(c.key) || []).length" class="ccal-marks" aria-hidden="true">
              <i v-for="it in (byDay.get(c.key) || []).slice(0, 4)" :key="it.key" :data-kind="it.type === 'race' ? 'race' : it.kind" />
            </span>
            <span class="ccal-chips" aria-hidden="true">
              <span v-for="it in (byDay.get(c.key) || []).slice(0, 2)" :key="it.key" class="ccal-chip" :data-kind="it.type === 'race' ? 'race' : it.kind" @mouseenter="showCard($event, it)" @mouseleave="hideCard">{{ it.title }}</span>
              <span v-if="(byDay.get(c.key) || []).length > 2" class="ccal-more">+{{ (byDay.get(c.key) || []).length - 2 }} more</span>
            </span>
          </button>
        </li>
      </ol>

      <!-- Week: seven days side by side, each with everything that is on -->
      <ol v-else-if="view === 'week'" class="ccal-week" :class="{ 'is-loading': loading }" aria-label="Days of the week">
        <li v-for="d in weekDaysShown" :key="d.key" class="ccal-wday" :class="{ today: d.key === todayKey }">
          <header>
            <span class="ccal-wdow">{{ d.weekday }}</span>
            <span class="ccal-n">{{ d.day }}</span>
          </header>
          <ul class="ccal-wlist">
            <li v-for="it in byDay.get(d.key) || []" :key="it.key" class="ccal-witem" :data-kind="it.type === 'race' ? 'race' : it.kind" @mouseenter="showCard($event, it)" @mouseleave="hideCard">
              <span class="ccal-wtime">{{ timeText(it.at) }}</span>
              <span class="ccal-wname">{{ it.title }}</span>
              <small v-if="it.type === 'race'" class="ccal-wsub">{{ it.kind === 'bingo' ? 'Bingo' : 'Competition' }} {{ it.label }}</small>
            </li>
          </ul>
        </li>
      </ol>

      <!-- The details, for the month or for the day picked -->
      <div class="ccal-agenda" :class="{ 'is-list': view === 'list' }" aria-live="polite">
        <header v-if="view !== 'list'" class="ccal-agenda-head">
          <h3>{{ agendaTitle }}</h3>
          <button v-if="selected" class="btn-text" type="button" @click="selected = ''">Show the whole {{ view }}</button>
        </header>
        <p v-if="!days.length" class="dash-empty">{{ emptyText }}{{ canManage ? ' Add an event and everyone in the clan will see it.' : '' }}</p>
        <section v-for="day in days" :key="day.key" class="ccal-dayblock">
          <h4 v-if="!selected || view !== 'month'">{{ dayTitle(day.key) }}</h4>
          <ul class="ccal-list">
            <li v-for="it in day.items" :key="it.key" class="ccal-item" :data-kind="it.type === 'race' ? 'race' : it.kind">
              <span class="ccal-time">{{ timeText(it.at) }}<small v-if="it.type === 'event' && it.endsAt">to {{ timeText(it.endsAt) }}</small></span>
              <div class="ccal-what">
                <template v-if="it.type === 'race'">
                  <RouterLink class="ccal-title" :to="it.url">{{ it.title }}</RouterLink>
                  <span class="ccal-tag">{{ it.kind === 'bingo' ? 'Bingo' : 'Competition' }} {{ it.label }}</span>
                </template>
                <template v-else>
                  <b class="ccal-title">{{ it.title }}</b>
                  <span class="ccal-tag">{{ kindLabel(it.kind) }}<template v-if="it.repeats"> · repeats</template></span>
                  <span v-if="it.location" class="ccal-where">{{ it.location }}</span>
                  <p v-if="it.description" class="ccal-desc">{{ it.description }}</p>
                  <ClanRsvp :slug="slug" :item="it" :member="isMember" @changed="setRsvp(it, $event)" />
                  <span v-if="canManage" class="ccal-manage">
                    <button class="btn-text" type="button" :disabled="busy" @click="edit(it)">{{ it.repeats ? 'Change every one' : 'Change' }}</button>
                    <button v-if="it.repeats" class="btn-text" type="button" :disabled="busy" @click="skip(it)">{{ asking === `skip:${it.key}` ? 'Skip this day?' : 'Skip this day' }}</button>
                    <button class="btn-text ccal-danger" type="button" :disabled="busy" @click="remove(it)">{{ asking === `del:${it.id}` ? (it.repeats ? 'Delete every one?' : 'Delete?') : it.repeats ? 'Delete every one' : 'Delete' }}</button>
                  </span>
                </template>
              </div>
            </li>
          </ul>
        </section>
      </div>
      <p v-if="error && !form" class="auth-error" role="alert">{{ error }}</p>
    </template>
    <!-- What an item on the month says, in the site's larger hover card (nothing on a phone, which has no hover) -->
    <Teleport to="body">
      <div v-if="card" ref="cardEl" class="ccal-card" :class="{ 'is-below': card.below }" :style="{ left: `${card.left}px`, top: `${card.top}px` }" :data-kind="card.details.kind" role="tooltip" aria-hidden="true">
        <header class="ccal-card-head">
          <b>{{ card.details.title }}</b>
          <small>{{ card.details.tag }}</small>
        </header>
        <dl class="ccal-card-rows">
          <div v-for="[label, value] in card.details.rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
        </dl>
        <p v-if="card.details.notes" class="ccal-card-notes">{{ card.details.notes }}</p>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import CopyButton from '@/components/CopyButton.vue'
import ClanCalendarEventModal from '@/components/clans/ClanCalendarEventModal.vue'
import ClanRsvp from '@/components/clans/ClanRsvp.vue'
import { track } from '@/utils/analytics'
import { LIST_DAYS, blankForm, bodyFromForm, dayKey, dayTitle, formFromEvent, itemDetails, itemsByDay, kindLabel, monthGrid, monthTitle, rangeTitle, timeText, weekDays, weekStart, zoneName } from '@/utils/clanCalendar'
import { tooltipPosition } from '@/utils/tooltipPosition'
import '@/assets/css/clan-calendar.css'

const props = defineProps({ slug: { type: String, required: true } })

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const VIEWS = [{ key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }, { key: 'list', label: 'List' }]
const STEP_NAME = { week: 'week', month: 'month', list: `${LIST_DAYS / 7} weeks` }
const VIEW_KEY = 'tickgains-clan-calendar-view'
const today = new Date()
const todayKey = dayKey(today)
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

// The view last used is kept for next time.
const storedView = () => {
  try {
    const v = localStorage.getItem(VIEW_KEY)
    return VIEWS.some((x) => x.key === v) ? v : 'month'
  } catch {
    return 'month'
  }
}
const view = ref(storedView())
// Any day inside what is shown: the month, the week or the stretch of the list.
const anchor = ref(midnight(today))
const data = ref({ events: [], races: [] })
const canManage = ref(false)
const isMember = ref(false)
const loaded = ref(false)
const loading = ref(false)
const selected = ref('')
const form = ref(null)
const busy = ref(false)
const error = ref('')
const asking = ref('')
const zone = zoneName()

const grid = computed(() => monthGrid(anchor.value.getFullYear(), anchor.value.getMonth()))
// The days asked for and shown: [start, end), as local midnights.
const range = computed(() => {
  if (view.value === 'month') return { start: grid.value.start, end: grid.value.end }
  if (view.value === 'week') {
    const start = weekStart(anchor.value)
    return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7) }
  }
  const a = anchor.value
  return { start: a, end: new Date(a.getFullYear(), a.getMonth(), a.getDate() + LIST_DAYS) }
})
const weekDaysShown = computed(() => weekDays(range.value.start))
const title = computed(() => (view.value === 'month' ? monthTitle(anchor.value.getFullYear(), anchor.value.getMonth()) : rangeTitle(range.value.start, range.value.end)))
const monthName = computed(() => anchor.value.toLocaleDateString([], { month: 'long' }))
const isCurrent = computed(() => (view.value === 'month' ? anchor.value.getFullYear() === today.getFullYear() && anchor.value.getMonth() === today.getMonth() : todayKey >= dayKey(range.value.start) && todayKey < dayKey(range.value.end)))
const byDay = computed(() => itemsByDay(data.value.events, data.value.races, range.value))
// The days to list: the one picked, or every day that has something on (for a month, only the days of that month).
const days = computed(() => {
  const inMonth = (k) => view.value !== 'month' || grid.value.cells.find((c) => c.key === k)?.inMonth
  const keys = selected.value && view.value === 'month' ? [selected.value] : [...byDay.value.keys()].filter(inMonth).sort()
  return keys.filter((k) => byDay.value.has(k)).map((key) => ({ key, items: byDay.value.get(key) }))
})
const agendaTitle = computed(() => (selected.value && view.value === 'month' ? dayTitle(selected.value) : view.value === 'week' ? 'This week in detail' : `In ${monthName.value}`))
const emptyText = computed(() => (selected.value && view.value === 'month' ? 'Nothing is planned for this day.' : view.value === 'week' ? 'Nothing is planned this week.' : view.value === 'list' ? 'Nothing is planned in this stretch.' : 'Nothing is planned this month.'))

const say = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')
const dayLabel = (c) => {
  const n = (byDay.value.get(c.key) || []).length
  return `${dayTitle(c.key)}${n ? `, ${n} ${n === 1 ? 'thing' : 'things'} planned` : ''}`
}

// Only the newest request may fill the page, so clicking through months quickly cannot show an older one.
let latest = 0
async function load() {
  const mine = ++latest
  loading.value = true
  try {
    const out = await clansApi.calendar(props.slug, range.value.start.toISOString(), range.value.end.toISOString())
    if (mine !== latest) return
    data.value = { events: out.events || [], races: out.races || [] }
    canManage.value = Boolean(out.viewer?.canManage)
    isMember.value = Boolean(out.viewer?.role)
    error.value = ''
  } catch (err) {
    if (mine !== latest) return
    error.value = say(err)
  } finally {
    if (mine === latest) {
      loading.value = false
      loaded.value = true
    }
  }
}
onMounted(load)
// Moving to other days, or to another view, asks for them. The day picked stays only while it is still in view.
watch(() => `${view.value}:${range.value.start.getTime()}`, () => {
  hideCard()
  if (selected.value && !(selected.value >= dayKey(range.value.start) && selected.value < dayKey(range.value.end))) selected.value = ''
  load()
})

function step(by) {
  const a = anchor.value
  if (view.value === 'month') anchor.value = new Date(a.getFullYear(), a.getMonth() + by, 1)
  else anchor.value = new Date(a.getFullYear(), a.getMonth(), a.getDate() + by * (view.value === 'week' ? 7 : LIST_DAYS))
}
function goToday() {
  anchor.value = midnight(new Date())
}
function setView(key) {
  if (key === view.value) return
  view.value = key
  selected.value = ''
  try {
    localStorage.setItem(VIEW_KEY, key)
  } catch {
    // Not kept, but it still works for this visit.
  }
  track('clan_calendar_view', { view: key })
}
function pick(key) {
  selected.value = selected.value === key ? '' : key
  // Picking a day of a neighbouring month shows that month, with the day still picked.
  const cell = grid.value.cells.find((c) => c.key === key)
  if (cell && !cell.inMonth) {
    anchor.value = new Date(cell.date.getFullYear(), cell.date.getMonth(), 1)
    selected.value = key
  }
}

// A member's answer for a day of an event: the counts come back and replace the ones on the page.
function setRsvp(item, rsvp) {
  const found = data.value.events.find((e) => e.id === item.id && Date.parse(e.startsAt) === item.at)
  if (found) found.rsvp = rsvp
}

// --- the hover card ---------------------------------------------------------------------------------------------------------------------
// Rest the mouse on an item of the month and its details show in a card above it (or below, near the top of the screen). The card does not take the
// pointer, so it never gets in the way; scrolling, leaving, changing month or Escape puts it away.
const SHOW_AFTER_MS = 250
const card = ref(null)
const cardEl = ref(null)
let cardTimer = 0
const canHover = () => window.matchMedia?.('(hover: hover)').matches !== false

function showCard(event, item) {
  if (!canHover()) return
  const target = event.currentTarget
  clearTimeout(cardTimer)
  cardTimer = window.setTimeout(async () => {
    if (!target.isConnected) return
    card.value = { details: itemDetails(item), left: -9999, top: -9999, below: false }
    await nextTick()
    if (!cardEl.value) return
    const p = tooltipPosition(target.getBoundingClientRect(), { width: cardEl.value.offsetWidth, height: cardEl.value.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
    card.value = { ...card.value, left: p.left, top: p.top, below: p.below }
  }, SHOW_AFTER_MS)
}
function hideCard() {
  clearTimeout(cardTimer)
  card.value = null
}
const onEscape = (e) => e.key === 'Escape' && hideCard()
onMounted(() => {
  window.addEventListener('scroll', hideCard, true)
  window.addEventListener('keydown', onEscape)
})
onBeforeUnmount(() => {
  hideCard()
  window.removeEventListener('scroll', hideCard, true)
  window.removeEventListener('keydown', onEscape)
})

// --- the form ---------------------------------------------------------------------------------------------------------------------------
function openForm(values) {
  form.value = values || blankForm()
  error.value = ''
}
const closeForm = () => {
  form.value = null
  error.value = ''
}
const edit = (item) => {
  asking.value = ''
  openForm(formFromEvent(item.raw))
}

async function run(fn) {
  busy.value = true
  error.value = ''
  try {
    await fn()
    return true
  } catch (err) {
    error.value = say(err)
    return false
  } finally {
    busy.value = false
  }
}

const save = async (values) => {
  const body = bodyFromForm(values)
  const ok = await run(async () => {
    if (values.id) await clansApi.calendarUpdate(props.slug, values.id, body)
    else await clansApi.calendarAdd(props.slug, body)
  })
  if (!ok) return
  track(values.id ? 'clan_calendar_change' : 'clan_calendar_add', { repeats: body.repeatEvery > 0 ? 1 : 0 })
  // Show the days the event lands in.
  const at = new Date(body.startsAt)
  form.value = null
  if (at >= range.value.start && at < range.value.end) await load()
  else anchor.value = midnight(at)
}

// A second click confirms: skipping a day and deleting are not undone.
async function skip(item) {
  const id = `skip:${item.key}`
  if (asking.value !== id) {
    asking.value = id
    return
  }
  asking.value = ''
  if (await run(() => clansApi.calendarSkip(props.slug, item.id, new Date(item.at).toISOString()))) await load()
}
async function remove(item) {
  const id = `del:${item.id}`
  if (asking.value !== id) {
    asking.value = id
    return
  }
  asking.value = ''
  if (await run(() => clansApi.calendarDelete(props.slug, item.id))) {
    track('clan_calendar_delete')
    await load()
  }
}

// The subscribe link: the calendar file, which Google, Apple and Outlook calendars keep up to date by themselves.
async function copyFeed() {
  track('clan_calendar_subscribe')
  try {
    await navigator.clipboard.writeText(clansApi.calendarFeed(props.slug))
    return true
  } catch {
    return false
  }
}
</script>
