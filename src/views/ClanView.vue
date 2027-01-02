<template>
  <div class="clan clan-detail">
    <PageSkeleton v-if="loading" kind="clan" />

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Clan not found</h1>
      <p>That clan does not exist, or the link is wrong. Ask whoever shared it for the right one.</p>
      <RouterLink class="btn btn-primary" to="/">Back home</RouterLink>
    </section>

    <template v-else-if="view">
    <div class="chx-layout">
      <!-- Who the clan is, what to do about it, the week in four numbers and the facts: a column beside the page, so the content starts at the top -->
      <header class="cd-head cbn chx-side">
        <div class="cd-top">
          <RouterLink class="hero-back" :to="{ name: 'clans' }">← All clans</RouterLink>
        </div>
        <!-- The clan's identity: a crest with its first letter beside the name, and what the viewer is to it -->
        <div class="chx-id">
          <span class="chx-crest" aria-hidden="true">{{ crestLetter }}</span>
          <div class="cd-title">
            <h1>{{ view.clan.name }}</h1>
            <span v-if="roleLabel || view.clan.official" class="chx-tags">
              <span v-if="roleLabel" class="clan-role">{{ roleLabel }}</span>
              <span v-if="view.clan.official" class="clan-role is-official">Official</span>
            </span>
          </div>
        </div>
        <p v-if="view.clan.description" class="cd-desc">{{ view.clan.description }}</p>
        <div class="cbn-actions">
          <button v-if="canAsk" class="btn btn-primary chx-join" type="button" aria-haspopup="dialog" @click="joinOpen = true">{{ view.clan.openJoin ? 'Join this clan' : 'Ask to join' }}</button>
          <button v-if="view.viewer.inviteToken" class="btn btn-primary cd-copy cbn-invite" type="button" @click="inviteOpen = true"><ShareIcon name="share" />Invite people</button>
          <RouterLink class="btn btn-ghost chx-wrapped" :to="{ name: 'clanWrapped', params: { slug: view.clan.slug } }">
            <span class="chx-wrapped-l"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>Clan Wrapped {{ wrappedYear }}</span>
            <span aria-hidden="true">→</span>
          </RouterLink>
          <CopyButton v-if="!view.viewer.inviteToken" class="btn btn-ghost cd-copy chx-link" done-label="Link copied!" :action="share"><ShareIcon name="share" />Share</CopyButton>
        </div>
        <p v-if="!view.viewer.role && !view.clan.acceptingRequests" class="chx-closed">This clan is not taking new join requests right now.</p>
        <dl class="cbn-stats">
          <div><dt>Members</dt><dd>{{ view.members.length }}</dd></div>
          <div><dt>XP this week</dt><dd :class="{ 'is-gain': weekTotal > 0 }">{{ weekTotal > 0 ? `+${formatXp(weekTotal)}` : '-' }}</dd></div>
          <div><dt>Active this week</dt><dd>{{ activeCount }}</dd></div>
          <div><dt>Live competitions</dt><dd>{{ liveCount }}</dd></div>
        </dl>
        <div class="chx-facts">
        <p class="cd-meta">
          <span v-if="foundedText" class="cd-staff" title="The date the group was started on Wise Old Man">Founded <b>{{ foundedText }}</b></span>
          <span v-else>Created <b>{{ createdText }}</b></span>
          <span v-if="view.clan.clanChat" class="cd-staff">Clan chat <b>{{ view.clan.clanChat }}</b></span>
          <span v-if="view.clan.homeworld" class="cd-staff">Homeworld <b>{{ view.clan.homeworld }}</b></span>
          <span v-if="owner" class="cd-staff">Owner <RouterLink :to="profileRoute(owner)">{{ owner.displayName }}</RouterLink></span>
          <span v-if="mods.length && mods.length <= MODS_INLINE" class="cd-staff">{{ mods.length === 1 ? 'Moderator' : 'Moderators' }}
            <span class="chx-v"><template v-for="(m, i) in mods" :key="m.username"><template v-if="i">, </template><RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink></template></span>
          </span>
          <span v-else-if="mods.length" class="cd-staff">Moderators
            <button type="button" class="btn-text cd-mods-toggle" :aria-expanded="modsOpen" aria-controls="cd-mods" @click="modsOpen = !modsOpen"><b>{{ mods.length }}</b> <span aria-hidden="true">{{ modsOpen ? '↑' : '↓' }}</span></button>
          </span>
          <span v-if="links.length" class="cd-staff cd-links">Links
            <span class="chx-v"><template v-for="(l, i) in links" :key="l.kind"><template v-if="i"> · </template><a :href="l.href" target="_blank" rel="noopener noreferrer nofollow ugc">{{ l.label }}</a></template></span>
          </span>
        </p>
        <p v-if="modsOpen && mods.length > MODS_INLINE" id="cd-mods" class="cd-mods">
          <template v-for="(m, i) in mods" :key="m.username"><RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink><template v-if="i < mods.length - 1"> · </template></template>
        </p>
        </div>
      </header>

      <div class="chx-content">
      <ClanImportProgress v-if="view.viewer.canManage" :slug="view.clan.slug" @progress="load" />

      <div class="clan-grid cbn-solo">
        <div class="clan-main">
          <!-- People waiting to be let in: a line on every tab until they are answered, and the Requests tab itself -->
          <p v-if="view.viewer.canManage && view.requests.length && tab !== 'requests'" class="chx-waiting">
            <b>{{ view.requests.length }} {{ view.requests.length === 1 ? 'person is' : 'people are' }} waiting to join.</b>
            <button class="btn-text" type="button" @click="setTab('requests')">Review requests →</button>
          </p>

          <!-- Where to look -->
          <div class="cbn-tabs" role="tablist" aria-label="Clan sections">
            <button v-for="t in TABS" :id="`cbn-tab-${t.key}`" :key="t.key" type="button" role="tab" class="cbn-tab" :class="{ on: tab === t.key }" :aria-selected="tab === t.key" @click="setTab(t.key)">
              {{ t.label }}<span v-if="tabCount(t.key)" class="cbn-n">{{ tabCount(t.key) }}</span>
            </button>
          </div>

          <!-- The clan at a glance: what is on, who is ahead and what happened lately -->
          <div v-if="tab === 'overview'" class="chx-ov">
            <!-- What is on now (or next), across the whole top -->
            <section v-if="featured.length || view.viewer.canManage" class="cl-sec chx-ov-comp" aria-labelledby="clan-comp-h">
              <header class="cl-sec-head">
                <h2 id="clan-comp-h" class="sec-title">{{ featured.length ? (featured[0].status === 'running' ? 'On now' : 'Next up') : 'Competitions' }}</h2>
                <RouterLink v-if="view.viewer.canManage" class="btn btn-primary clan-start" :to="{ name: 'clanStart', params: { slug: view.clan.slug } }">Start a competition</RouterLink>
              </header>
              <ClanCompetitionList v-if="featured.length" :items="featured" />
              <p v-else class="dash-empty">{{ view.viewer.canManage ? 'No competition is on. Start one and everyone in the clan takes part.' : 'No competition is on right now.' }}</p>
            </section>

            <!-- The next few things on the clan's calendar -->
            <ClanNextUp class="chx-ov-comp" :slug="view.clan.slug" :can-manage="view.viewer.canManage" @more="setTab('calendar')" />

            <!-- What the clan has done so far, as big numbers -->
            <dl class="chx-glance" aria-label="The clan so far">
              <div><dt>Total XP</dt><dd>{{ formatXp(totalXp) }}</dd></div>
              <div><dt>Total level</dt><dd>{{ totalLevel.toLocaleString('en-US') }}</dd></div>
              <div v-if="maxedCount"><dt>Maxed members</dt><dd>{{ maxedCount }}</dd></div>
              <div v-if="ranCount"><dt>Competitions run</dt><dd>{{ ranCount }}</dd></div>
              <div v-if="bestDay"><dt>Best day</dt><dd>{{ formatXp(bestDay.value) }}</dd></div>
            </dl>

            <!-- What happened lately and the clan's records -->
            <ClanActivity :slug="view.clan.slug" compact @loaded="activityData = $event" @more="setTab('activity')" />

            <!-- Who is on top, and what is on -->
            <div class="chx-ov-side">
            <section v-if="topGainers.length" class="cl-sec" aria-labelledby="clan-top-h">
              <header class="cl-sec-head">
                <h2 id="clan-top-h" class="sec-title">Top this week</h2>
                <button class="btn-text" type="button" @click="setTab('members')">All members →</button>
              </header>
              <div class="chx-lead">
                <RouterLink class="tav-link" :to="profileRoute(topGainers[0])" :aria-label="`Open ${topGainers[0].displayName}'s profile`"><ThemedAvatar frame="chx-lead-avatar" :name="topGainers[0].username" /></RouterLink>
                <span class="chx-lead-who">
                  <small>Leading the week</small>
                  <RouterLink :to="profileRoute(topGainers[0])">{{ topGainers[0].displayName }}</RouterLink>
                  <small v-if="leadShare">{{ leadShare }}% of the clan's XP</small>
                </span>
                <b class="chx-lead-gain">+{{ formatXp(topGainers[0].weekGain) }}</b>
              </div>
              <ol v-if="topGainers.length > 1" class="cbn-top" start="2">
                <li v-for="(m, i) in topGainers.slice(1)" :key="m.username">
                  <span class="cn-rank" aria-hidden="true">{{ i + 2 }}</span>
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
            </div>
          </div>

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

          <!-- What the clan has planned -->
          <ClanCalendar v-else-if="tab === 'calendar'" :slug="view.clan.slug" />

          <!-- Join requests -->
          <section v-else-if="tab === 'requests' && view.viewer.canManage" class="cl-sec clan-requests" aria-labelledby="clan-req-h">
            <header class="cl-sec-head">
              <h2 id="clan-req-h" class="sec-title">Join requests <span v-if="view.requests.length" class="clan-req-count">{{ view.requests.length }}</span></h2>
              <span class="dash-hint">asked from this page or through the invite link</span>
            </header>
            <p v-if="!view.requests.length" class="dash-empty">Nobody is waiting to join. When someone asks, they show up here and in your notifications.</p>
            <ul v-else class="clan-reqs cl-panel">
              <li v-for="r in view.requests" :key="r.username" class="clan-req" :class="{ 'is-focus': r.username.toLowerCase() === focusUser }" :data-request="r.username">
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
            <!-- A leader whose own profile is not in the clan (they left): one press puts it back, no searching -->
            <p v-for="p in missingMine" :key="p.username" class="chx-rejoin">
              <span><b>{{ p.displayName }}</b> is not in {{ view.clan.name }}.</span>
              <button class="btn btn-ghost" type="button" :disabled="busy" @click="rejoin(p)">Add back</button>
            </p>
            <!-- One row of tools: find someone already here, or add someone new in a window of its own -->
            <div v-if="view.viewer.canManage || view.members.length > 12" class="chx-mtools">
              <input v-if="view.members.length > 12" v-model="memberQuery" class="cimp-search" type="search" autocomplete="off" placeholder="Find a member" aria-label="Find a member" data-1p-ignore />
              <button v-if="view.viewer.canManage" class="btn btn-ghost chx-add-btn" type="button" aria-haspopup="dialog" @click="addOpen = true">+ Add member</button>
            </div>
            <ClanAddMemberModal v-if="view.viewer.canManage && addOpen" :slug="view.clan.slug" :members="view.members.map((m) => m.username)" @added="load" @close="addOpen = false" />
            <p v-if="!view.members.length" class="dash-empty">Nobody has joined yet. Share the invite link and the members show up here.</p>
            <p v-if="view.members.length && !shownMembers.length" class="dash-empty">Nobody here by that name.<template v-if="view.viewer.canManage"> This only looks through the current members. To add someone, use + Add member.</template></p>
            <ul v-else-if="view.members.length" class="clan-members cl-panel">
              <li v-for="m in shownMembers" :key="m.username" class="clan-member">
                <span class="clan-pos" aria-hidden="true">{{ m.rank }}</span>
                <RouterLink class="tav-link" :to="profileRoute(m)" :aria-label="`Open ${m.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="m.username" /></RouterLink>
                <div class="clan-who">
                  <span class="clan-name">
                    <RouterLink :to="profileRoute(m)">{{ m.displayName }}</RouterLink>
                    <svg v-if="m.verified" class="clan-tick" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Verified owner"><title>Verified: this profile's owner joined</title><circle cx="12" cy="12" r="9.5" /><path d="M8 12.5l2.7 2.7L16 9.5" /></svg>
                    <span v-if="m.isOwner" class="clan-chip">Owner</span>
                    <span v-else-if="isDeputy(m)" class="clan-chip">Deputy owner</span>
                    <span v-else-if="m.role === 'mod'" class="clan-chip">Mod</span>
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

      </div>
      </div>
    </div>
    </template>

    <ClanJoinModal v-if="joinOpen && view" :clan="view.clan" :members="view.members.map((m) => m.username.toLowerCase())" @close="joinOpen = false" @joined="load" />
    <ClanInviteModal v-if="inviteOpen && view?.viewer.inviteToken" :clan="view.clan" :token="view.viewer.inviteToken" @close="inviteOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/clan.css'
import CopyButton from '@/components/CopyButton.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ClanAddMemberModal from '@/components/clans/ClanAddMemberModal.vue'
import ClanJoinModal from '@/components/clans/ClanJoinModal.vue'
import ClanCompetitionList from '@/components/clans/ClanCompetitionList.vue'
import ClanActivity from '@/components/clans/ClanActivity.vue'
import ClanDetailsSettings from '@/components/clans/ClanDetailsSettings.vue'
import ClanRequirements from '@/components/clans/ClanRequirements.vue'
import ClanReport from '@/components/clans/ClanReport.vue'
import RequirementChecks from '@/components/clans/RequirementChecks.vue'
import ClanCalendar from '@/components/clans/ClanCalendar.vue'
import ClanNextUp from '@/components/clans/ClanNextUp.vue'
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
// Asking to join opens from a button in the header (and from a link ending in #join).
const joinOpen = ref(false)
const canAsk = computed(() => Boolean(view.value) && !view.value.viewer.role && view.value.clan.acceptingRequests)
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
    if (tab.value === 'requests' && !view.value.viewer.canManage) tab.value = 'overview'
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
onMounted(async () => {
  await load()
  showFocused()
  if (route.hash === '#join' && canAsk.value) joinOpen.value = true
})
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
  // The owner stays in their own clan (they delete it instead of leaving), so nobody gets a Leave or Remove for them.
  if (m.isOwner) return false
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


// Share the clan's page: the phone's own share sheet where there is one (nothing is celebrated, the sheet is the answer), otherwise the link is copied.
async function share() {
  const url = clansApi.pageUrl(view.value.clan.slug)
  if (typeof navigator.share === 'function') {
    track('clan_share', { method: 'native', item: view.value.clan.name })
    try {
      await navigator.share({ title: view.value.clan.name, text: `${view.value.clan.name} on TickGains`, url })
    } catch {
      // Closed without sharing.
    }
    return false
  }
  return copy(url, 'Clan page link copied')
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
// The viewer's own profiles that are not in this clan (only a leader can put themselves back; everyone else asks to join).
const missingMine = computed(() => (view.value?.viewer.canManage ? profiles.value.filter((p) => !view.value.members.some((m) => m.username.toLowerCase() === p.username.toLowerCase())) : []))
async function rejoin(p) {
  busy.value = true
  try {
    await clansApi.addMember(view.value.clan.slug, p.username)
    showToast(`${p.displayName} is back in the clan.`)
    await load()
  } catch (err) {
    showToast(message(err))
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
  const list = [{ key: 'overview', label: 'Overview' }, { key: 'members', label: 'Members' }, { key: 'competitions', label: 'Competitions' }, { key: 'calendar', label: 'Calendar' }, { key: 'activity', label: 'Activity' }]
  const role = view.value?.viewer.role
  if (role === 'owner' || role === 'mod') list.splice(2, 0, { key: 'requests', label: 'Requests' })
  if (role === 'owner' || role === 'mod') list.push({ key: 'report', label: 'Report' })
  if (role) list.push({ key: 'settings', label: role === 'owner' ? 'Settings' : 'Invite' })
  return list
})
const TAB_KEYS = ['overview', 'members', 'requests', 'competitions', 'calendar', 'activity', 'report', 'settings']
const tab = ref(TAB_KEYS.includes(route.query.tab) ? route.query.tab : 'overview')
// A link that names a tab (the bell's Respond goes to ?tab=requests) opens it, also when this clan's page is already showing; the requests are fetched again so a new one is there.
// ?request=<username> goes straight to that person's row: it scrolls into view and is highlighted until the leader answers or leaves.
const focusUser = ref(String(route.query.request || '').toLowerCase())
async function showFocused() {
  if (!focusUser.value || tab.value !== 'requests' || !view.value) return
  await nextTick()
  const row = [...document.querySelectorAll('.clan-req')].find((el) => el.dataset.request.toLowerCase() === focusUser.value)
  row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
watch(() => [route.query.tab, route.query.request], async ([key, who]) => {
  focusUser.value = String(who || '').toLowerCase()
  const next = TAB_KEYS.includes(key) ? key : 'overview'
  if (next !== tab.value) {
    tab.value = next
    if (next === 'requests') await load()
  } else if (next === 'requests' && focusUser.value && !view.value?.requests.some((r) => r.username.toLowerCase() === focusUser.value)) {
    await load() // a request that came in after this page loaded
  }
  showFocused()
})
function setTab(key) {
  tab.value = key
  router.replace({ query: { ...route.query, tab: key === 'overview' ? undefined : key } })
}
// Of the clan's own rank names (imported from Wise Old Man) only Owner and Deputy owner are shown; the rest are left off
const isDeputy = (m) => String(m.rankTitle || '').trim().toLowerCase() === 'deputy owner'
const crestLetter = computed(() => (Array.from(String(view.value?.clan.name || '').trim())[0] || '?').toUpperCase())
const addOpen = ref(false)
const tabCount = (key) => (key === 'members' ? view.value.members.length : key === 'requests' ? view.value.requests.length : key === 'competitions' ? entries.value.length : 0)

const weekTotal = computed(() => (view.value?.members || []).reduce((sum, m) => sum + m.weekGain, 0))
const activeCount = computed(() => (view.value?.members || []).filter((m) => m.weekGain > 0).length)
// What share of all the XP the clan gained this week the leader gained (left out under 1%).
const leadShare = computed(() => (weekTotal.value > 0 && topGainers.value.length ? Math.round((topGainers.value[0].weekGain / weekTotal.value) * 100) : 0))
// What the clan has done so far: all its members' XP and levels added up, the competitions it has run, and its biggest day (from the Activity records).
const totalXp = computed(() => (view.value?.members || []).reduce((sum, m) => sum + (m.overallXp || 0), 0))
const totalLevel = computed(() => (view.value?.members || []).reduce((sum, m) => sum + (m.overallLevel || 0), 0))
const maxedCount = computed(() => (view.value?.members || []).filter((m) => m.overallLevel >= 2277).length)
const ranCount = computed(() => entries.value.filter((c) => c.status === 'finished' || c.status === 'running').length)
const activityData = ref(null)
const bestDay = computed(() => activityData.value?.records.find((r) => r.key === 'best-day') || null)
const liveCount = computed(() => entries.value.filter((c) => c.status === 'running').length)
// What is on now (or, failing that, the next one to start), the week's top five, and the last few results.
const featured = computed(() => {
  const open = entries.value.filter((c) => c.status === 'running')
  return open.length ? open : entries.value.filter((c) => c.status === 'scheduled').slice(0, 1)
})
const topGainers = computed(() => (view.value?.members || []).filter((m) => m.weekGain > 0).slice(0, 5))
const recent = computed(() => entries.value.filter((c) => c.status === 'finished').slice(0, 3))
</script>
