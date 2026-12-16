<template>
  <section class="acp" aria-labelledby="acp-h">
    <header class="acp-intro">
      <h2 id="acp-h" class="sec-title">Your profiles</h2>
      <p>Switch profiles from the account menu in the top corner: the selected one is the profile every page shows. Each profile's settings are used by the planner, the calculators and the Smart Planner whenever it is selected. The default profile is the one selected each time you sign in.</p>
    </header>

    <p v-if="loading" class="acc-empty">Loading…</p>
    <template v-else>
      <div v-if="!verified.length" class="acp-none">
        <p class="acc-empty">No profile yet. Open a profile page and press Claim to make it yours; its settings appear here.</p>
        <RouterLink class="btn btn-primary" :to="{ name: 'players' }">Find your profile</RouterLink>
      </div>

      <ul v-else class="acp-list">
        <li v-for="c in verified" :key="c.id" class="acp-item" :class="{ 'is-main': isMain(c.player) }">
          <div class="acp-head">
            <span class="acp-av"><PlayerAvatar :name="c.player.username" /></span>
            <div class="acp-id">
              <div class="acp-name">
                <b>{{ c.player.displayName }}</b>
                <AccountRename :profile="c.player" @renamed="reload" />
                <span class="acp-chip is-ok"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>Verified owner</span>
                <span v-if="isMain(c.player)" class="acp-chip is-main">Selected</span>
                <button v-else type="button" class="acp-makemain" @click="makeMain(c.player)">Select</button>
                <span v-if="isDefault(c.player)" class="acp-chip"><svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>Default{{ verified.length > 1 ? ' on sign in' : '' }}</span>
                <button v-else type="button" class="acp-makemain" @click="makeDefault(c.player)">Make default</button>
              </div>
              <small>{{ isMain(c.player) ? 'Selected now: every page and planner starts from this profile and its settings.' : 'Used when this profile is selected in a planner or calculator.' }}</small>
            </div>
            <div class="acp-links">
              <RouterLink :to="{ name: 'playerDetail', params: { username: c.player.username } }">Profile <span aria-hidden="true">→</span></RouterLink>
              <RouterLink :to="{ name: 'planner', query: { u: c.player.username } }">Planner <span aria-hidden="true">→</span></RouterLink>
            </div>
          </div>

          <div class="acp-grid">
            <AccountTypeToggle
              :model-value="of(c.player).members"
              :iron="of(c.player).iron"
              @update:model-value="(v) => change(c.player, { members: v })"
              @update:iron="(v) => change(c.player, { iron: v })"
            />
            <div class="acp-field">
              <span class="acct-label">Build</span>
              <select class="acp-select" :value="of(c.player).build" :aria-label="`Build of ${c.player.displayName}`" @change="change(c.player, { build: $event.target.value })">
                <option v-for="b in BUILDS" :key="b.key" :value="b.key">{{ b.label }}</option>
              </select>
            </div>
            <div v-if="of(c.player).iron" class="acp-field">
              <span class="acct-label">Kind of ironman</span>
              <select class="acp-select" :value="of(c.player).ironKind" :aria-label="`Kind of ironman for ${c.player.displayName}`" @change="change(c.player, { ironKind: $event.target.value })">
                <option v-for="k in IRON_KINDS" :key="k.key" :value="k.key">{{ k.label }}</option>
              </select>
            </div>
            <div class="acp-field">
            <span class="acct-label">Hours played a day</span>
            <div class="acp-hours" role="group" :aria-label="`Hours ${c.player.displayName} plays a day`">
              <button type="button" aria-label="Half an hour less" :disabled="of(c.player).hours <= MIN_PLAY_HOURS" @click="change(c.player, { hours: of(c.player).hours - 0.5 })">−</button>
              <b>{{ of(c.player).hours }} h</b>
              <button type="button" aria-label="Half an hour more" :disabled="of(c.player).hours >= MAX_PLAY_HOURS" @click="change(c.player, { hours: of(c.player).hours + 0.5 })">+</button>
            </div>
            </div>
          </div>

          <AccountProfileRunelite v-if="runelite && (isAdmin || runelite.key || runelite.characters.length)" :name="c.player.displayName" :status="runelite" />
        </li>

        <li v-for="c in waiting" :key="c.id" class="acp-wait">
          <div>
            <div class="acp-name"><RouterLink :to="{ name: 'playerDetail', params: { username: c.player.username } }"><b>{{ c.player.displayName }}</b></RouterLink><span class="acp-chip" :class="c.expired ? 'is-bad' : ''">{{ c.expired ? 'Claim expired' : 'Waiting for your code' }}</span></div>
            <small v-if="!c.expired && c.code">Send this code in game to <b>{{ contact }}</b> from {{ c.player.displayName }}.</small>
          </div>
          <code v-if="!c.expired && c.code" class="acp-code">{{ c.code }}</code>
        </li>

        <li class="acp-claim">
          <RouterLink :to="{ name: 'players' }">
            <span class="acp-plus" aria-hidden="true">+</span>
            <span><b>Claim another profile</b><small>Open its profile page and press Claim.</small></span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import AccountTypeToggle from '@/components/AccountTypeToggle.vue'
import AccountRename from '@/components/account/AccountRename.vue'
import AccountProfileRunelite from '@/components/account/AccountProfileRunelite.vue'
import { startRuneliteSync, useRuneliteSync } from '@/composables/useRuneliteSync'
import { claimsApi } from '@/api/claims'
import { chooseProfile, setDefaultProfile, useAuth } from '@/composables/useAuth'
import { MAX_PLAY_HOURS, MIN_PLAY_HOURS } from '@/composables/usePlayHours'
import { useProfileSettings } from '@/composables/useProfileSettings'
import { BUILDS, IRON_KINDS } from '@/data/builds'
import { profilePageApi } from '@/api/profilePage'
import { track } from '@/utils/analytics'

// The account's profiles, each with the settings that carry across the site: members or free-to-play, ironman, and the hours played a day.
const claims = ref([])
const contact = ref('')
const loading = ref(true)
const { selectedProfile, defaultProfileChoice, isAdmin } = useAuth()
const settings = useProfileSettings()
// Until the plugin is listed, the RuneLite line only shows for admins and people who have connected it.
const { status: runelite } = useRuneliteSync()

// The first profile claimed comes first, the same order as the account menu.
const claimedAt = (c) => new Date(c.decidedAt || c.createdAt || 0).getTime()
const verified = computed(() => claims.value.filter((c) => c.status === 'verified').sort((a, b) => claimedAt(a) - claimedAt(b)))
const waiting = computed(() => claims.value.filter((c) => c.status !== 'verified'))
const of = (player) => settings.settingsOf(player.displayName)
const isMain = (player) => selectedProfile.value?.username === player.username
const isDefault = (player) => defaultProfileChoice.value?.username === player.username

function change(player, patch) {
  settings.set(player.displayName, patch)
  track('profile_setting_changed', { setting: Object.keys(patch)[0] })
  // The kind of account is also shown on the public profile, beside the name.
  if ('build' in patch || 'iron' in patch || 'ironKind' in patch) {
    const now = of(player)
    profilePageApi.save(player.username, { build: now.build, ironKind: now.iron ? now.ironKind : null }).catch(() => {})
  }
}
async function makeMain(player) {
  await chooseProfile(player.username)
  track('profile_made_main')
}
function makeDefault(player) {
  setDefaultProfile(player.username)
  track('profile_made_default')
}

async function load() {
  try {
    const res = await claimsApi.mine()
    claims.value = res.claims
    contact.value = res.contact
    // Every profile gets settings of its own, starting from what the planners have been using.
    settings.seed(verified.value.map((c) => c.player))
  } catch {
    claims.value = []
  } finally {
    loading.value = false
  }
}
// After a rename the profiles are read again, so the new name shows.
const reload = () => load()
onMounted(() => {
  load()
  startRuneliteSync()
})
</script>
