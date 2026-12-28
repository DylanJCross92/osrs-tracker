<template>
  <div class="clan clan-detail">
    <PageSkeleton v-if="loading" kind="clan" />

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Clan not found</h1>
      <p>That clan does not exist, or the link is wrong. Ask whoever shared it for the right one.</p>
      <RouterLink class="btn btn-primary" to="/">Back home</RouterLink>
    </section>

    <template v-else-if="view">
      <header class="cd-head cbn">
        <div class="cd-top">
          <RouterLink class="hero-back" :to="{ name: 'clans' }">← All clans</RouterLink>
          <span v-if="roleLabel" class="clan-role">{{ roleLabel }}</span>
          <span v-if="view.clan.official" class="clan-role is-official">Official</span>
        </div>
        <div class="cd-title">
          <h1>{{ view.clan.name }}</h1>
          <div class="cbn-actions">
            <RouterLink class="btn btn-ghost" :to="{ name: 'clanWrapped', params: { slug: view.clan.slug } }">Clan Wrapped {{ wrappedYear }}</RouterLink>
            <button v-if="view.viewer.inviteToken" class="btn btn-primary cd-copy cbn-invite" type="button" @click="inviteOpen = true"><ShareIcon name="share" />Invite people</button>
            <CopyButton v-else class="btn btn-ghost cd-copy" :action="() => copy(clansApi.pageUrl(view.clan.slug), 'Clan page link copied')">Copy page link</CopyButton>
          </div>
        </div>
        <p v-if="view.clan.description" class="cd-desc">{{ view.clan.description }}</p>
        <p class="cd-meta">
          <span v-if="foundedText" class="cd-staff" title="The date the group was started on Wise Old Man">Founded <b>{{ foundedText }}</b></span>
          <span v-else>Created {{ createdText }}</span>
          <span v-if="view.clan.clanChat" class="cd-staff">Clan chat <b>{{ view.clan.clanChat }}</b></span>
          <span v-if="view.clan.homeworld" class="cd-staff">Homeworld <b>{{ view.clan.homeworld }}</b></span>
          <span v-if="owner" class="cd-staff">Owner <RouterLink :to="profileRoute(owner)">{{ owner.displayName }}</RouterLink></span>
          <span v-if="mods.length && mods.length <= MODS_INLINE" class="cd-staff">{{ mods.length === 1 ? 'Moderator' : 'Moderators' }}
            <template v-for="(m, i) in mods" :key="m.username"><template v-if="i">, </template><RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink></template>
          </span>
          <span v-else-if="mods.length" class="cd-staff">
            <button type="button" class="btn-text cd-mods-toggle" :aria-expanded="modsOpen" aria-controls="cd-mods" @click="modsOpen = !modsOpen"><b>{{ mods.length }}</b> moderators <span aria-hidden="true">{{ modsOpen ? '↑' : '↓' }}</span></button>
          </span>
          <span v-if="links.length" class="cd-staff cd-links">
            <template v-for="(l, i) in links" :key="l.kind"><template v-if="i"> · </template><a :href="l.href" target="_blank" rel="noopener noreferrer nofollow ugc">{{ l.label }}</a></template>
          </span>
        </p>
        <p v-if="modsOpen && mods.length > MODS_INLINE" id="cd-mods" class="cd-mods">
          <template v-for="(m, i) in mods" :key="m.username"><RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink><template v-if="i < mods.length - 1"> · </template></template>
        </p>
        <dl class="cbn-stats">
          <div><dt>Members</dt><dd>{{ view.members.length }}</dd></div>
          <div><dt>XP this week</dt><dd :class="{ 'is-gain': weekTotal > 0 }">{{ weekTotal > 0 ? `+${formatXp(weekTotal)}` : '-' }}</dd></div>
          <div><dt>Active this week</dt><dd>{{ activeCount }}</dd></div>
          <div><dt>Live competitions</dt><dd>{{ liveCount }}</dd></div>
        </dl>
      </header>

      <ClanImportProgress v-if="view.viewer.canManage" :slug="view.clan.slug" @progress="load" />

      <div class="clan-grid" :class="{ 'cbn-solo': view.viewer.role }">
        <div class="clan-main">
          <!-- People waiting to be let in -->
          <section v-if="view.requests.length" class="cl-sec clan-requests" aria-labelledby="clan-req-h">
            <header class="cl-sec-head">
              <h2 id="clan-req-h" class="sec-title">Join requests <span class="clan-req-count">{{ view.requests.length }}</span></h2>
              <span class="dash-hint">asked through the invite link</span>
            </header>
            <ul class="clan-reqs cl-panel">
              <li v-for="r in view.requests" :key="r.username" class="clan-req">
                <RouterLink class="tav-link" :to="profileRoute(r)" :aria-label="`Open ${r.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="r.username" /></RouterLink>
                <div class="clan-who">
                  <span class="clan-name"><RouterLink :to="profileRoute(r)">{{ r.displayName }}</RouterLink></span>
                  <small><OverallLevel :level="r.overallLevel" empty="Not synced yet" /> · asked {{ agoText(r.requestedAt) }}</small>
                  <RequirementChecks v-if="r.checks" :checks="r.checks" compact :label="`How ${r.displayName} measures up`" />
                </div>
                <span class="clan-req-actions">
                  <button class="btn btn-primary clan-req-yes" type="button" :disabled="busy" @click="answer(r, true)">Approve</button>
                  <button class="btn btn-ghost clan-req-no" type="button" :disabled="busy" @click="answer(r, false)">Decline</button>
                </span>
              </li>
            </ul>
          </section>

          <!-- Where to look -->
          <div class="cbn-tabs" role="tablist" aria-label="Clan sections">
            <button v-for="t in TABS" :id="`cbn-tab-${t.key}`" :key="t.key" type="button" role="tab" class="cbn-tab" :class="{ on: tab === t.key }" :aria-selected="tab === t.key" @click="setTab(t.key)">
              {{ t.label }}<span v-if="tabCount(t.key)" class="cbn-n">{{ tabCount(t.key) }}</span>
            </button>
          </div>

          <!-- The clan at a glance: what is on, who is ahead and what happened lately -->
          <template v-if="tab === 'overview'">
            <section class="cl-sec" aria-labelledby="clan-comp-h">
              <header class="cl-sec-head">
                <h2 id="clan-comp-h" class="sec-title">{{ featured.length ? (featured[0].status === 'running' ? 'On now' : 'Next up') : 'Competitions' }}</h2>
                <RouterLink v-if="view.viewer.canManage" class="btn btn-primary clan-start" :to="{ name: 'clanStart', params: { slug: view.clan.slug } }">Start a competition</RouterLink>
              </header>
              <ClanCompetitionList v-if="featured.length" :items="featured" />
              <p v-else class="dash-empty">{{ view.viewer.canManage ? 'No competition is on. Start one and everyone in the clan takes part.' : 'No competition is on right now.' }}</p>
            </section>

            <section v-if="topGainers.length" class="cl-sec" aria-labelledby="clan-top-h">
              <header class="cl-sec-head">
                <h2 id="clan-top-h" class="sec-title">Top gainers this week</h2>
                <button class="btn-text" type="button" @click="setTab('members')">All members →</button>
              </header>
              <ol class="cbn-top">
                <li v-for="(m, i) in topGainers" :key="m.username">
                  <span class="cn-rank" :class="{ gold: i === 0 }" aria-hidden="true">{{ i + 1 }}</span>
                  <RouterLink class="tav-link" :to="profileRoute(m)" :aria-label="`Open ${m.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="m.username" /></RouterLink>
                  <span class="cn-who">
                    <RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink>
                    <span class="cn-bar" aria-hidden="true"><i :style="{ width: `${Math.max((m.weekGain / topGainers[0].weekGain) * 100, 4)}%` }" /></span>
                  </span>
                  <b class="cn-gain">+{{ formatXp(m.weekGain) }}</b>
                </li>
              </ol>
            </section>
            <p v-else-if="view.members.length" class="dash-empty">Nobody in the clan has gained XP in the last 7 days.</p>

            <section v-if="recent.length" class="cl-sec" aria-labelledby="clan-recent-h">
              <header class="cl-sec-head">
                <h2 id="clan-recent-h" class="sec-title">Recent results</h2>
                <button class="btn-text" type="button" @click="setTab('competitions')">All competitions →</button>
              </header>
              <ClanCompetitionList :items="recent" />
            </section>
          </template>

          <!-- Competitions and bingos, in one list -->
          <section v-else-if="tab === 'competitions'" class="cl-sec" aria-labelledby="clan-comp-all-h">
            <header class="cl-sec-head">
              <h2 id="clan-comp-all-h" class="sec-title">Competitions</h2>
              <RouterLink v-if="view.viewer.canManage" class="btn btn-primary clan-start" :to="{ name: 'clanStart', params: { slug: view.clan.slug } }">Start a competition</RouterLink>
            </header>
            <div v-if="bingos === null" class="dash-sk" aria-busy="true" aria-label="Loading competitions"><ul class="clan-comps"><li v-for="n in 2" :key="n" class="clan-comp"><span class="clan-comp-link"><span class="clan-comp-body"><span class="clan-comp-top"><b class="sk sk-w200">Competition title</b></span><span class="clan-comp-tags"><span class="cmt-tag sk sk-w80">Skill XP</span></span></span></span></li></ul></div>
            <p v-else-if="!entries.length" class="dash-empty">{{ view.viewer.canManage ? 'Nothing yet. Start a competition or a bingo and everyone in the clan takes part.' : 'No competitions yet.' }}</p>
            <template v-else>
              <div v-if="entries.length > 4" class="cbg-tabs" role="tablist" aria-label="Show">
                <button v-for="f in FILTERS" :key="f.key" type="button" class="cbg-tab" :class="{ on: filter === f.key }" role="tab" :aria-selected="filter === f.key" :disabled="f.key !== 'all' && !filterCount(f.key)" @click="setFilter(f.key)">{{ f.label }}<span v-if="f.key !== 'all'" class="cbn-n">{{ filterCount(f.key) }}</span></button>
              </div>
              <ClanCompetitionList :items="shownEntries" />
              <button v-if="hiddenPast > 0" class="btn-text cbg-more" type="button" @click="showAllPast = true">Show {{ hiddenPast }} older</button>
            </template>
          </section>

          <!-- Members -->
          <!-- Records and what happened lately -->
          <ClanActivity v-else-if="tab === 'activity'" :slug="view.clan.slug" />

          <ClanReport v-else-if="tab === 'report' && view.viewer.canManage" :slug="view.clan.slug" />

          <!-- Invite link, Discord and the owner's controls, kept off the main pages -->
          <div v-else-if="tab === 'settings' && view.viewer.role" class="cbn-settings">
          <ClanDetailsSettings v-if="view.viewer.role === 'owner'" :clan="view.clan" @saved="onDetailsSaved" />
          <section v-if="view.viewer.inviteToken" class="cl-sec" aria-labelledby="clan-invite-h">
            <header class="cl-sec-head">
              <h2 id="clan-invite-h" class="sec-title">Invite people</h2>
              <p class="cl-sec-blurb">Anyone can ask to join with their RuneScape name, no account needed. You approve each request.</p>
            </header>
            <div class="cl-panel cl-panel-pad">
            <button class="clan-invite-card" type="button" aria-label="Open the invite card to share" @click="inviteOpen = true">
              <img :src="clansApi.inviteImageUrl(view.viewer.inviteToken)" :alt="`Invite card for ${view.clan.name}`" loading="lazy" />
            </button>
            <input class="clan-link" type="text" readonly :value="clansApi.inviteUrl(view.viewer.inviteToken)" aria-label="Invite link" @focus="$event.target.select()" />
            <div class="clan-btns">
              <CopyButton class="btn btn-primary" :action="copyInvite">Copy invite link</CopyButton>
              <button class="btn btn-ghost" type="button" @click="inviteOpen = true">Share card</button>
            </div>
            <button v-if="view.viewer.canManage" class="btn-text clan-newlink" type="button" :disabled="busy" @click="resetInvite" @blur="confirming = ''">{{ confirming === '@reset' ? 'The old link stops working. Sure?' : 'Make a new link' }}</button>
            </div>
          </section>

          <ClanRequirements v-if="view.viewer.role === 'owner'" :clan="view.clan" @saved="onRequirementsSaved" />
          <ClanDiscordSettings v-if="view.viewer.role === 'owner' && view.discord" :slug="view.clan.slug" :discord="view.discord" />

          <section v-if="view.viewer.role === 'owner'" class="cl-sec clan-danger">
            <header class="cl-sec-head">
              <h2 class="sec-title">Owner</h2>
              <p class="cl-sec-blurb">Who can ask to join, and removing the clan.</p>
            </header>
            <div class="cl-panel cl-panel-pad">
            <div class="clan-switch-block">
              <div class="clan-switch-row">
                <button type="button" class="clan-switch" :class="{ on: view.clan.acceptingRequests }" role="switch" :aria-checked="view.clan.acceptingRequests" aria-label="Accept new join requests" :disabled="busy" @click="toggleRequests"><i /></button>
                <b class="clan-switch-label">Join requests</b>
              </div>
              <p class="clan-switch-help">{{ view.clan.acceptingRequests ? 'Anyone can ask to join from this page or with the invite link.' : 'The invite link is not taking new requests. Ones already waiting can still be answered.' }}</p>
            </div>
            <p class="clan-note">Deleting the clan removes it for everyone, along with its competitions.</p>
            <button v-if="!deleteOpen" class="btn btn-ghost" type="button" :disabled="busy" @click="openDelete">Delete clan</button>
            <form v-else class="clan-delete" novalidate @submit.prevent="deleteClan">
              <label class="clan-field">
                <span>Type <b>Delete</b> to confirm</span>
                <input ref="deleteInput" v-model="deleteText" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Delete" data-1p-ignore :disabled="busy" @keydown.esc.stop="closeDelete" />
              </label>
              <p class="clan-note">This removes {{ view.clan.name }}, its members and all of its competitions for everyone. It cannot be undone.</p>
              <div class="clan-btns">
                <button class="btn clan-delete-go" type="submit" :disabled="busy || !deleteReady">{{ busy ? 'Deleting…' : 'Delete this clan' }}</button>
                <button class="btn btn-ghost" type="button" :disabled="busy" @click="closeDelete">Cancel</button>
              </div>
            </form>
            </div>
          </section>
          </div>

          <section v-else class="cl-sec" aria-labelledby="clan-members-h">
            <header class="cl-sec-head">
              <h2 id="clan-members-h" class="sec-title">Members</h2>
              <span class="dash-hint">XP gained in the last 7 days</span>
            </header>
            <ClanAddMember v-if="view.viewer.canManage" :slug="view.clan.slug" :members="view.members.map((m) => m.username)" @added="load" />
            <p v-if="!view.members.length" class="dash-empty">Nobody has joined yet. Share the invite link and the members show up here.</p>
            <input v-if="view.members.length > 12" v-model="memberQuery" class="cimp-search" type="search" autocomplete="off" placeholder="Find a member" aria-label="Find a member" data-1p-ignore />
            <p v-if="view.members.length && !shownMembers.length" class="dash-empty">Nobody here by that name.</p>
            <ul v-else-if="view.members.length" class="clan-members cl-panel">
              <li v-for="m in shownMembers" :key="m.username" class="clan-member">
                <span class="clan-pos" aria-hidden="true">{{ m.rank }}</span>
                <RouterLink class="tav-link" :to="profileRoute(m)" :aria-label="`Open ${m.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="m.username" /></RouterLink>
                <div class="clan-who">
                  <span class="clan-name">
                    <RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink>
                    <svg v-if="m.verified" class="clan-tick" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Verified owner"><title>Verified: this profile's owner joined</title><circle cx="12" cy="12" r="9.5" /><path d="M8 12.5l2.7 2.7L16 9.5" /></svg>
                    <span v-if="m.isOwner" class="clan-chip">Owner</span>
                    <span v-else-if="m.rankTitle || m.role === 'mod'" class="clan-chip">{{ m.rankTitle || 'Mod' }}</span>
                  </span>
                  <small><OverallLevel :level="m.overallLevel" empty="Not synced yet" /><template v-if="m.joinedAt"> · joined {{ joinedText(m.joinedAt) }}</template><template v-for="fact in importedFacts(m)" :key="fact"> · {{ fact }}</template></small>
                </div>
                <span class="clan-gain" :class="{ 'is-up': m.weekGain > 0 }">{{ m.weekGain > 0 ? `+${formatXp(m.weekGain)}` : '-' }}</span>
                <span class="clan-actions">
                  <button v-if="view.viewer.role === 'owner' && (m.verified || m.role === 'mod')" class="btn-text" type="button" :title="m.role === 'mod' ? '' : 'Moderators can add and remove members and run competitions'" @click="toggleMod(m)">{{ m.role === 'mod' ? 'Remove mod' : 'Make mod' }}</button>
                  <button v-if="canRemove(m)" class="btn-text clan-remove" type="button" :disabled="busy" @click="remove(m)" @blur="confirming = ''">
                    {{ confirming === m.username ? (isMine(m) ? 'Leave?' : 'Remove?') : isMine(m) ? 'Leave' : 'Remove' }}
                  </button>
                </span>
              </li>
            </ul>
          </section>
        </div>

        <aside v-if="!view.viewer.role" class="clan-side">
          <section id="join" class="cl-sec">
            <header class="cl-sec-head"><h2 class="sec-title">{{ view.clan.openJoin ? 'Join this clan' : 'Ask to join' }}</h2></header>
            <div class="cl-panel cl-panel-pad">
              <ClanAskToJoin v-if="view.clan.acceptingRequests" :slug="view.clan.slug" :instant="view.clan.openJoin" :requirements="view.clan.requirements" from="clan_page" :members="view.members.map((m) => m.username.toLowerCase())" @joined="load" />
              <p v-else class="clan-note">This clan is not taking new join requests right now.</p>
            </div>
          </section>

        </aside>
      </div>
    </template>

    <ClanInviteModal v-if="inviteOpen && view?.viewer.inviteToken" :clan="view.clan" :token="view.viewer.inviteToken" @close="inviteOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/clan.css'
import CopyButton from '@/components/CopyButton.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ClanAddMember from '@/components/clans/ClanAddMember.vue'
import ClanAskToJoin from '@/components/clans/ClanAskToJoin.vue'
import ClanCompetitionList from '@/components/clans/ClanCompetitionList.vue'
import ClanActivity from '@/components/clans/ClanActivity.vue'
import ClanDetailsSettings from '@/components/clans/ClanDetailsSettings.vue'
import ClanRequirements from '@/components/clans/ClanRequirements.vue'
import ClanReport from '@/components/clans/ClanReport.vue'
import RequirementChecks from '@/components/clans/RequirementChecks.vue'
import ClanDiscordSettings from '@/components/clans/ClanDiscordSettings.vue'
import ClanImportProgress from '@/components/clans/ClanImportProgress.vue'
import ClanInviteModal from '@/components/clans/ClanInviteModal.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import OverallLevel from '@/components/OverallLevel.vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'
import { clanLinks, importedFacts } from '@/utils/clanMember'
import { setPageMeta } from '@/utils/pageMeta'
import { wrappedSeason } from '@/utils/wrapped'

const wrappedYear = wrappedSeason().year
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const { profiles } = useAuth()

const view = ref(null)
// The member list can be long (a clan may have 500), so it can be searched. Each member keeps their place in the weekly ranking.
const memberQuery = ref('')
const shownMembers = computed(() => {
  const q = memberQuery.value.trim().toLowerCase()
  const all = (view.value?.members || []).map((m, i) => ({ ...m, rank: i + 1 }))
  return q ? all.filter((m) => m.displayName.toLowerCase().includes(q) || m.username.toLowerCase().includes(q)) : all
})
const loading = ref(true)
const notFound = ref(false)
const busy = ref(false)
// A button that needs a second press to act holds its key here until pressed again or left.
const confirming = ref('')
const inviteOpen = ref(false)
// The clan's bingos load with the clan (null until then) and are listed with its competitions.
const bingos = ref(null)
async function loadBingos() {
  try {
    bingos.value = (await clansApi.bingoList(route.params.slug)).events.filter((b) => b.status !== 'cancelled')
  } catch {
    bingos.value = []
  }
}

async function load() {
  try {
    view.value = await clansApi.get(route.params.slug)
    notFound.value = false
    setPageMeta({ title: view.value.clan.name, description: `${view.value.clan.name}, a clan on TickGains.`, path: `/clans/${view.value.clan.slug}` })
    loadBingos()
  } catch (err) {
    view.value = null
    notFound.value = err instanceof ApiError && err.status === 404
    if (!notFound.value) showToast('Could not load the clan right now.')
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(() => route.params.slug, () => {
  bingos.value = null
  filter.value = 'all'
  showAllPast.value = false
  loading.value = true
  load()
})

// Who runs the clan, from its members: the owner's own profile (when they have joined with one) and any moderators.
const owner = computed(() => view.value?.members.find((m) => m.isOwner) || null)
// More moderators than this are tucked behind a "N moderators" button, so a clan with a big staff keeps a tidy header.
const MODS_INLINE = 3
const modsOpen = ref(false)
const mods = computed(() => (view.value?.members || []).filter((m) => m.role === 'mod' && !m.isOwner))
const roleLabel = computed(() => ({ owner: 'Owner', mod: 'Moderator', member: 'Member' })[view.value?.viewer.role] || '')
const foundedText = computed(() => (view.value.clan.foundedAt ? new Date(view.value.clan.foundedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''))
const links = computed(() => clanLinks(view.value.clan.links))
const joinedText = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
const createdText = computed(() => new Date(view.value.clan.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))
const profileRoute = (m) => ({ name: 'playerDetail', params: { username: m.username } })

// Members the signed-in account owns (it can take them out of the clan).
const isMine = (m) => profiles.value.some((p) => p.username.toLowerCase() === m.username.toLowerCase())
const canRemove = (m) => {
  const role = view.value.viewer.role
  if (m.isOwner && role !== 'owner') return false
  return isMine(m) || role === 'owner' || (role === 'mod' && m.role !== 'mod')
}

const message = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text)
    showToast(done)
    track('clan_link_copy', { what: done.includes('Invite') ? 'invite' : 'page' })
    return true
  } catch {
    showToast('Could not copy. Select the link and copy it by hand.')
    return false
  }
}


async function copyInvite() {
  track('clan_share', { method: 'copy_link', item: view.value.clan.name })
  return copy(clansApi.inviteUrl(view.value.viewer.inviteToken), 'Invite link copied')
}

// Each risky action asks for a second press.
async function act(key, fn, doneText) {
  if (confirming.value !== key) {
    confirming.value = key
    return false
  }
  confirming.value = ''
  busy.value = true
  try {
    await fn()
    if (doneText) showToast(doneText)
    return true
  } catch (err) {
    showToast(message(err))
    return false
  } finally {
    busy.value = false
  }
}
async function remove(m) {
  const ok = await act(m.username, () => clansApi.remove(view.value.clan.slug, m.username), isMine(m) ? 'You left the clan.' : `${m.displayName} was removed.`)
  if (ok) await load()
}
// The owner saved new details: show them at once and keep the tab title in step.
// The owner saved what the clan asks for: the requests waiting are measured again next time the page loads.
async function onRequirementsSaved(requirements) {
  view.value.clan.requirements = requirements
  showToast(requirements.items.length ? 'Join requirements saved.' : 'Join requirements removed.')
  if (view.value.requests.length) await load()
}
function onDetailsSaved(clan) {
  Object.assign(view.value.clan, { name: clan.name, description: clan.description, clanChat: clan.clanChat, homeworld: clan.homeworld })
  setPageMeta({ title: clan.name, description: `${clan.name}, a clan on TickGains.`, path: `/clans/${clan.slug}` })
  showToast('Clan details saved.')
}

async function toggleRequests() {
  busy.value = true
  const turnOn = !view.value.clan.acceptingRequests
  try {
    await clansApi.setAcceptingRequests(view.value.clan.slug, turnOn)
    track('clan_requests_toggle', { on: turnOn })
    await load()
    showToast(turnOn ? 'The clan is taking join requests again.' : 'New join requests are off.')
  } catch (err) {
    showToast(message(err))
  } finally {
    busy.value = false
  }
}
async function answer(r, yes) {
  busy.value = true
  try {
    if (yes) await clansApi.approveRequest(view.value.clan.slug, r.username)
    else await clansApi.declineRequest(view.value.clan.slug, r.username)
    showToast(yes ? `${r.displayName} joined the clan.` : `${r.displayName}'s request was declined.`)
    track('clan_request_answer', { approved: yes })
    await load()
  } catch (err) {
    showToast(message(err))
    await load()
  } finally {
    busy.value = false
  }
}
// "just now", "5 minutes ago", "3 hours ago", "2 days ago".
function agoText(d) {
  const mins = Math.max(Math.floor((Date.now() - new Date(d).getTime()) / 60_000), 0)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
async function toggleMod(m) {
  busy.value = true
  try {
    await clansApi.setModerator(view.value.clan.slug, m.username, m.role !== 'mod')
    await load()
  } catch (err) {
    showToast(message(err))
  } finally {
    busy.value = false
  }
}
async function resetInvite() {
  const ok = await act('@reset', () => clansApi.resetInvite(view.value.clan.slug), 'New invite link made.')
  if (ok) await load()
}
// Deleting asks for the word "Delete" to be typed first, so it cannot happen by a stray click.
const deleteOpen = ref(false)
const deleteText = ref('')
const deleteInput = ref(null)
const deleteReady = computed(() => deleteText.value.trim().toLowerCase() === 'delete')
async function openDelete() {
  deleteOpen.value = true
  deleteText.value = ''
  await nextTick()
  deleteInput.value?.focus()
}
function closeDelete() {
  deleteOpen.value = false
  deleteText.value = ''
}
async function deleteClan() {
  if (!deleteReady.value || busy.value) return
  busy.value = true
  try {
    await clansApi.delete(view.value.clan.slug, deleteText.value.trim())
    showToast('Clan deleted.')
    router.push({ name: 'clans' })
  } catch (err) {
    showToast(message(err))
  } finally {
    busy.value = false
  }
}

// --- competitions ---------------------------------------------------------------------------------------------------
// Running first, then the next to start, then the ones that are over (newest first).
const ORDER = { running: 0, scheduled: 1, finished: 2, cancelled: 3 }
const byOrder = (list) =>
  [...list].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.status === 'scheduled' ? new Date(a.startsAt) - new Date(b.startsAt) : new Date(b.startsAt) - new Date(a.startsAt)))
// Competitions and bingos together, in one list.
const entries = computed(() => byOrder([...(view.value?.competitions || []), ...(bingos.value || []).map((b) => ({ ...b, isBingo: true, slug: view.value.clan.slug }))]))
const FILTERS = [{ key: 'all', label: 'All' }, { key: 'running', label: 'Running' }, { key: 'scheduled', label: 'Upcoming' }, { key: 'finished', label: 'Finished' }]
const filter = ref('all')
const showAllPast = ref(false)
const PAST_SHOWN = 5
const filterCount = (key) => entries.value.filter((e) => e.status === key).length
const setFilter = (key) => {
  filter.value = key
  showAllPast.value = false
}
// What the list shows: the chosen status, with the finished ones cut to the latest few until asked for.
const matching = computed(() => (filter.value === 'all' ? entries.value : entries.value.filter((e) => e.status === filter.value)))
const shownEntries = computed(() => {
  if (showAllPast.value) return matching.value
  let past = 0
  return matching.value.filter((e) => e.status !== 'finished' || past++ < PAST_SHOWN)
})
const hiddenPast = computed(() => matching.value.length - shownEntries.value.length)

// --- the page's sections ---------------------------------------------------------------------------------------------
// Members get an Invite tab; the owner's tab is Settings (invite link, Discord and the owner's controls).
const TABS = computed(() => {
  const list = [{ key: 'overview', label: 'Overview' }, { key: 'members', label: 'Members' }, { key: 'competitions', label: 'Competitions' }, { key: 'activity', label: 'Activity' }]
  const role = view.value?.viewer.role
  if (role === 'owner' || role === 'mod') list.push({ key: 'report', label: 'Member report' })
  if (role) list.push({ key: 'settings', label: role === 'owner' ? 'Settings' : 'Invite' })
  return list
})
const tab = ref(['overview', 'members', 'competitions', 'activity', 'report', 'settings'].includes(route.query.tab) ? route.query.tab : 'overview')
function setTab(key) {
  tab.value = key
  router.replace({ query: { ...route.query, tab: key === 'overview' ? undefined : key } })
}
const tabCount = (key) => (key === 'members' ? view.value.members.length : key === 'competitions' ? entries.value.length : 0)

const weekTotal = computed(() => (view.value?.members || []).reduce((sum, m) => sum + m.weekGain, 0))
const activeCount = computed(() => (view.value?.members || []).filter((m) => m.weekGain > 0).length)
const liveCount = computed(() => entries.value.filter((c) => c.status === 'running').length)
// What is on now (or, failing that, the next one to start), the week's top five, and the last few results.
const featured = computed(() => {
  const open = entries.value.filter((c) => c.status === 'running')
  return open.length ? open : entries.value.filter((c) => c.status === 'scheduled').slice(0, 1)
})
const topGainers = computed(() => (view.value?.members || []).filter((m) => m.weekGain > 0).slice(0, 5))
const recent = computed(() => entries.value.filter((c) => c.status === 'finished').slice(0, 3))
</script>
