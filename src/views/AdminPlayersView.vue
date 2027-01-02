<template>
  <div class="st">
    <header class="st-head">
      <div>
        <h1>Player Management</h1>
        <p>Every player on the site. Change a player's name after they change it in game: the profile tracked under the new name is merged into the old one.</p>
      </div>
    </header>

    <!-- The site owner also has the review queue: profiles set aside because their new name could not be verified. -->
    <div v-if="isOwner" class="ap-modes" role="tablist" aria-label="Which list">
      <button type="button" role="tab" class="ap-mode" :class="{ 'is-on': !queueMode }" :aria-selected="!queueMode" @click="queueMode = false">All players</button>
      <button type="button" role="tab" class="ap-mode" :class="{ 'is-on': queueMode }" :aria-selected="queueMode" @click="queueMode = true">Not found queue<span v-if="queued" class="ap-mode-n">{{ queued }}</span></button>
    </div>
    <p v-if="queueMode" class="ap-queue-note">Profiles you could not verify a new name for. Correct the name when you find it, or move one back to the main list.</p>

    <div class="ap-tools">
      <input v-model="query" class="st-search ap-search" type="search" placeholder="Name or old name" aria-label="Search players by name or old name" />
      <select v-model="sort" class="su-sort" aria-label="Sort by">
        <option value="newest">Newest first</option>
        <option value="name">A to Z</option>
        <option value="xp">Most XP</option>
        <option value="checked">Recently checked</option>
      </select>
      <label class="ap-claimed"><input v-model="claimedOnly" type="checkbox" /> Claimed only</label>
      <label v-if="!queueMode" class="ap-claimed"><input v-model="unavailableOnly" type="checkbox" /> Not on hiscores</label>
      <span v-if="total != null" class="ap-count">{{ total.toLocaleString('en-US') }} {{ total === 1 ? 'player' : 'players' }}</span>
    </div>

    <p v-if="notice" class="cl-banner" role="status">{{ notice }}</p>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-if="total == null && !error" class="st-empty">Loading…</p>
    <p v-else-if="total === 0" class="st-empty">{{ queueMode ? 'Nothing is waiting in the queue.' : unavailableOnly ? 'No player that is not on the hiscores matches that.' : claimedOnly ? 'No claimed player matches that.' : 'No player matches that.' }}</p>

    <ul v-else-if="total != null" class="ap-list">
      <li v-for="p in rows" :key="p.id">
        <PlayerAvatar :name="p.username" />
        <span class="ap-who">
          <span class="ap-name">
            <RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink>
            <HardcoreTag v-if="p.mode === 'hardcore' || p.hasBoth" />
          </span>
          <small v-if="p.oldNames.length">was {{ p.oldNames.join(', ') }}</small>
          <small v-if="p.owner">Owned by {{ p.owner }}</small>
          <small v-if="p.markedNotFound" class="ap-off">Marked not found on {{ day(p.markedNotFound) }}</small>
          <small v-if="p.unavailable" class="ap-off">Not on the hiscores for {{ p.unavailable.days }} {{ p.unavailable.days === 1 ? 'day' : 'days' }}, since {{ day(p.unavailable.since) }}</small>
        </span>
        <span class="ap-stat"><b>{{ p.level == null ? '–' : p.level.toLocaleString('en-US') }}</b><small>Total level</small></span>
        <span class="ap-stat"><b>{{ p.xp == null ? '–' : formatXp(p.xp) }}</b><small>Total XP</small></span>
        <span class="ap-stat" :title="p.xpGained == null ? '' : `+${p.xpGained.toLocaleString('en-US')} XP since ${day(p.added)}`">
          <b :class="{ 'stat-gain': p.xpGained > 0 }">{{ p.xpGained == null ? '–' : `+${formatXp(p.xpGained)} XP` }}</b>
          <small>{{ p.levelsGained == null ? 'Since joining' : `+${p.levelsGained.toLocaleString('en-US')} ${p.levelsGained === 1 ? 'level' : 'levels'} since joining` }}</small>
        </span>
        <span class="ap-stat"><b>{{ p.checked ? ago(p.checked) : '–' }}</b><small>Last checked</small></span>
        <span class="ap-stat ap-more"><b>{{ p.followers }}</b><small>Followers</small></span>
        <span class="ap-stat ap-more"><b>{{ day(p.added) }}</b><small>Added</small></span>
        <span class="ap-actions">
          <button class="btn btn-ghost ap-change" type="button" :aria-label="`Change the name of ${p.displayName}`" @click="changing = p">Change name</button>
          <button v-if="isOwner && queueMode" class="btn btn-ghost ap-change" type="button" :disabled="acting === p.id" :aria-label="`Move ${p.displayName} back to the main list`" @click="unmark(p)">Move back</button>
          <button v-else-if="isOwner" class="btn btn-ghost ap-change" type="button" :disabled="acting === p.id" title="Set this profile aside in the not found queue, because its new name could not be verified" :aria-label="`Mark ${p.displayName} as not found`" @click="mark(p)">Not found</button>
        </span>
      </li>
    </ul>

    <!-- Coming near this brings in the next players. The button is for when that could not be done. -->
    <div ref="end" class="ap-end">
      <span v-if="busy && total != null" role="status">Loading more…</span>
      <button v-else-if="hasMore && (failed || !watches)" class="btn btn-ghost" type="button" @click="more">Load more</button>
    </div>

    <ChangeNameDialog v-if="changing" :player="changing" @close="changing = null" @done="done" />
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats+admin-users.css'
import '@/assets/css/admin-users.css'
import '@/assets/css/admin-players.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import ChangeNameDialog from '@/components/admin/players/ChangeNameDialog.vue'
import { adminPlayersApi } from '@/api/adminPlayers'
import { useAuth } from '@/composables/useAuth'
import { formatXp } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Player Management', description: 'Every player on the site.', path: '/admin/players', noindex: true })

const { user } = useAuth()
// Only the site owner can set profiles aside and see the queue (the server enforces it too).
const isOwner = computed(() => !!user.value?.roles?.includes('owner'))
const queueMode = ref(false)
const queued = ref(0)
const acting = ref(null)
const query = ref('')
const sort = ref('newest')
const claimedOnly = ref(false)
const unavailableOnly = ref(false)
const rows = ref([])
const total = ref(null) // null until the first answer
const busy = ref(false)
const failed = ref(false)
const error = ref('')
const notice = ref('')
const changing = ref(null)
const pagesRead = ref(0)
const pageSize = ref(50)
const hasMore = computed(() => total.value != null && pagesRead.value * pageSize.value < total.value)
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// When the hiscores were last read: "5m ago", or the date once it is a week or more back.
function ago(at) {
  const text = formatRelative(at)
  return /^\d+[mhd]$/.test(text) ? `${text} ago` : text
}

// A player added while the list is being read moves the others down a place, so one can come back twice.
const unique = (list) => [...new Map(list.map((p) => [p.id, p])).values()]

// Only the answer to the latest question is used: a slow one for an earlier search must not replace a newer one.
let asked = 0
// The search, order and filter of the players on screen, which is what "more" must carry on from.
let shown = { q: '', sort: 'newest' }

// Reads `count` pages from page `from`: from the top for a new search, order or filter, or to refresh what is on screen after a change.
async function read(wanted, from, count) {
  const mine = ++asked
  busy.value = true
  failed.value = false
  try {
    const found = []
    let answer
    let page = from
    do {
      answer = await adminPlayersApi.list({ ...wanted, page })
      if (mine !== asked) return
      found.push(...answer.players)
    } while (++page < from + count && (page - 1) * answer.pageSize < answer.total)
    rows.value = unique(from === 1 ? found : [...rows.value, ...found])
    total.value = answer.total
    queued.value = answer.queued ?? 0
    pageSize.value = answer.pageSize
    pagesRead.value = page - 1
    shown = wanted
    error.value = ''
  } catch (err) {
    if (mine !== asked) return
    failed.value = true
    error.value = err.message
  }
  busy.value = false
  // The end of the list may still be in view (a tall screen), which the observer only says again if asked again.
  if (!failed.value) {
    await nextTick()
    look()
  }
}
const load = (count = 1) => read({ q: query.value.trim(), sort: sort.value, ...(claimedOnly.value && { claimed: true }), ...(unavailableOnly.value && !queueMode.value && { unavailable: true }), ...(queueMode.value && { queue: true }) }, 1, count)
const more = () => {
  if (!busy.value && hasMore.value) read(shown, pagesRead.value + 1, 1)
}

const end = ref(null)
const watches = typeof IntersectionObserver !== 'undefined'
let observer = null
function look() {
  if (!observer || !end.value) return
  observer.unobserve(end.value)
  observer.observe(end.value)
}

let timer = null
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => load(), 250)
})
watch([sort, claimedOnly, unavailableOnly, queueMode], () => load())
onMounted(() => {
  // Started a good way before the end is reached, so scrolling does not stop to wait.
  if (watches) observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { rootMargin: '600px 0px' })
  load()
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  observer?.disconnect()
})

// Sets a profile aside in the queue (or puts it back). It leaves this list at once, and the list is read again to keep the place in it.
async function mark(p) {
  acting.value = p.id
  try {
    await adminPlayersApi.markNotFound(p.id)
    notice.value = `${p.displayName} is in the not found queue.`
    error.value = ''
    await load(Math.max(1, pagesRead.value))
  } catch (err) {
    error.value = err.message
  }
  acting.value = null
}
async function unmark(p) {
  acting.value = p.id
  try {
    await adminPlayersApi.unmarkNotFound(p.id)
    notice.value = `${p.displayName} is back in the main list.`
    error.value = ''
    await load(Math.max(1, pagesRead.value))
  } catch (err) {
    error.value = err.message
  }
  acting.value = null
}

function done(message) {
  changing.value = null
  notice.value = message
  // As far down as was already read, so the place in the list is kept.
  load(Math.max(1, pagesRead.value))
}
</script>
