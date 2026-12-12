<template>
  <div class="st">
    <header class="st-head">
      <div>
        <h1>Player Management</h1>
        <p>Every player on the site. Change a player's name after they change it in game: the profile tracked under the new name is merged into the old one.</p>
      </div>
    </header>

    <div class="ap-tools">
      <input v-model="query" class="st-search ap-search" type="search" placeholder="Name or old name" aria-label="Search players by name or old name" />
      <select v-model="sort" class="su-sort" aria-label="Sort by">
        <option value="newest">Newest first</option>
        <option value="name">A to Z</option>
        <option value="xp">Most XP</option>
        <option value="checked">Recently checked</option>
      </select>
      <span v-if="data" class="ap-count">{{ data.total.toLocaleString('en-US') }} {{ data.total === 1 ? 'player' : 'players' }}</span>
    </div>

    <p v-if="notice" class="cl-banner" role="status">{{ notice }}</p>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-if="!data && !error" class="st-empty">Loading…</p>
    <p v-else-if="data && !data.players.length" class="st-empty">No player matches that.</p>

    <ul v-else-if="data" class="ap-list">
      <li v-for="p in data.players" :key="p.id">
        <PlayerAvatar :name="p.username" />
        <span class="ap-who">
          <span class="ap-name">
            <RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink>
            <HardcoreTag v-if="p.mode === 'hardcore' || p.hasBoth" />
          </span>
          <small v-if="p.oldNames.length">was {{ p.oldNames.join(', ') }}</small>
          <small v-if="p.owner">Owned by {{ p.owner }}</small>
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
        <button class="btn btn-ghost ap-change" type="button" :aria-label="`Change the name of ${p.displayName}`" @click="changing = p">Change name</button>
      </li>
    </ul>

    <nav v-if="pages > 1" class="ap-pages" aria-label="Pages">
      <button class="btn btn-ghost" type="button" :disabled="page <= 1" @click="page--">Previous</button>
      <span>Page {{ page }} of {{ pages }}</span>
      <button class="btn btn-ghost" type="button" :disabled="page >= pages" @click="page++">Next</button>
    </nav>

    <ChangeNameDialog v-if="changing" :player="changing" @close="changing = null" @done="done" />
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats+admin-users.css'
import '@/assets/css/admin-users.css'
import '@/assets/css/admin-players.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import ChangeNameDialog from '@/components/admin/players/ChangeNameDialog.vue'
import { adminPlayersApi } from '@/api/adminPlayers'
import { formatXp } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Player Management', description: 'Every player on the site.', path: '/admin/players', noindex: true })

const query = ref('')
const sort = ref('newest')
const page = ref(1)
const data = ref(null)
const error = ref('')
const notice = ref('')
const changing = ref(null)
const pages = computed(() => (data.value ? Math.max(1, Math.ceil(data.value.total / data.value.pageSize)) : 1))
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// When the hiscores were last read: "5m ago", or the date once it is a week or more back.
function ago(at) {
  const text = formatRelative(at)
  return /^\d+[mhd]$/.test(text) ? `${text} ago` : text
}

// Only the answer to the latest question is shown: a slow one for an earlier search must not replace a newer one.
let asked = 0
async function load() {
  const mine = ++asked
  try {
    const result = await adminPlayersApi.list({ q: query.value.trim(), sort: sort.value, page: page.value })
    if (mine !== asked) return
    data.value = result
    error.value = ''
  } catch (err) {
    if (mine === asked) error.value = err.message
  }
}

let timer = null
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => (page.value === 1 ? load() : (page.value = 1)), 250)
})
watch(sort, () => (page.value === 1 ? load() : (page.value = 1)))
watch(page, load)
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))

function done(message) {
  changing.value = null
  notice.value = message
  load()
}
</script>
