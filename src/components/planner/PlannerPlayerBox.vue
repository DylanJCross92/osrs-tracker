<template>
  <div class="ppb">
    <!-- Where the box should barely be noticed (the planner's start): who it is, and a way to change -->
    <div v-if="compact && player && !editing" class="ppb-line">
      <span class="ppb-line-for">Planning for</span>
      <RouterLink class="ppb-line-av" :to="{ name: 'playerDetail', params: { username: player.username } }" :aria-label="`Open ${player.displayName}'s profile`"><PlayerAvatar :name="player.username" /></RouterLink>
      <RouterLink class="pt-me-name" :to="{ name: 'playerDetail', params: { username: player.username } }">{{ player.displayName }}</RouterLink>
      <HardcoreTag v-if="player.mode === 'hardcore'" />
      <button v-if="viewingOther" class="pt-me-other" type="button" :title="`Back to ${ownName}`" @click="backToMe">Back to me</button>
      <div class="mpp-wrap">
        <button class="pt-me-other" type="button" :aria-expanded="popover && !isMe ? picking : undefined" :aria-haspopup="popover && !isMe ? 'dialog' : undefined" @click="isMe ? other() : change()">Change</button>
        <MyPlayerPicker v-if="picking" @pick="(p) => $emit('pick', p)" @other="other" @close="picking = false" />
      </div>
      <slot name="account" />
    </div>
    <!-- Your own player, already shown in the bar under the header: just a line saying whose stats are in use -->
    <div v-else-if="player && !editing && isMe" class="pt-me">
      <RouterLink class="pt-me-av" :to="{ name: 'playerDetail', params: { username: player.username } }" :aria-label="`Open ${player.displayName}'s profile`"><PlayerAvatar :name="player.username" /></RouterLink>
      <span class="pt-me-text">
        <span class="pt-me-line">Using <RouterLink class="pt-me-name" :to="{ name: 'playerDetail', params: { username: player.username } }">{{ player.displayName }}</RouterLink>'s stats<HardcoreTag v-if="player.mode === 'hardcore'" /></span>
        <span class="pt-me-sub">Overall {{ player.latest.overallLevel.toLocaleString('en-US') }} · updated {{ formatRelative(player.latest.capturedAt) }} · <button class="pt-me-other" type="button" @click="other">Look up someone else</button></span>
      </span>
      <span v-if="$slots.account" class="pt-me-account"><slot name="account" /></span>
    </div>
    <div v-else-if="player && !editing" class="pt-player">
      <RouterLink class="pt-avatar pt-profile-link" :to="{ name: 'playerDetail', params: { username: player.username } }" :aria-label="`Open ${player.displayName}'s profile`"><PlayerAvatar :name="player.username" /></RouterLink>
      <div class="pt-player-main">
        <span class="pt-name-row"><RouterLink class="pt-name" :to="{ name: 'playerDetail', params: { username: player.username }, ...(player.mode === 'hardcore' ? { query: { world: 'hardcore' } } : {}) }">{{ player.displayName }}</RouterLink><HardcoreTag v-if="player.mode === 'hardcore'" /></span>
        <span class="pt-stats">
          <span class="ovr"><img class="ovr-ic" :src="skillIconSrc('Overall')" alt="" width="16" height="16" />Overall <i>{{ player.latest.overallLevel.toLocaleString('en-US') }}</i></span>
          <span><i>{{ formatNum(player.latest.overallXp) }}</i> XP</span>
          <span>Updated {{ formatRelative(player.latest.capturedAt) }}</span>
        </span>
      </div>
      <div class="pt-player-actions">
        <!-- The page can put the account option (members, ironman, build) here, as part of the player -->
        <slot name="account" />
        <!-- Looking at someone who is not you: one press back to your own player -->
        <button v-if="viewingOther" class="pt-link pt-back" type="button" :title="`Back to ${ownName}`" @click="backToMe">Back to me</button>
        <div class="mpp-wrap">
          <button class="pt-link" type="button" :aria-expanded="popover ? picking : undefined" :aria-haspopup="popover ? 'dialog' : undefined" @click="change">Change</button>
          <MyPlayerPicker v-if="picking" @pick="(p) => $emit('pick', p)" @other="other" @close="picking = false" />
        </div>
      </div>
    </div>
    <!-- With no name yet it is one link, so it is not a second search box next to the page's own -->
    <div v-else-if="compact && !editing && !asking && !username && !lookingUp && !lookupError" class="ppb-line">
      <button class="pt-me-other ppb-ask" type="button" @click="ask">Add your RuneScape name</button>
      <span class="ppb-line-for">for your own times and costs</span>
      <slot name="account" />
    </div>
    <template v-else>
      <div class="suggest-wrap pt-find">
        <form class="add-player-form" autocomplete="off" @submit.prevent="$emit('submit')">
          <svg class="pt-find-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input ref="nameInput" v-tab-complete="suggestions" :value="username" type="search" name="osrs-player-lookup" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" :placeholder="placeholder" autocomplete="off" maxlength="12" :disabled="lookingUp" data-1p-ignore data-lpignore="true" @input="$emit('update:username', $event.target.value)" @focus="$emit('focus')" @blur="$emit('blur')" />
        </form>
        <RecentPlayers v-if="showRecent" @pick="(p) => $emit('pick', p)" />
        <ul v-if="suggestions.length" class="search-suggest">
          <li class="suggest-head">Already tracked</li>
          <li v-for="sg in suggestions" :key="`${sg.username}:${sg.mode}`">
            <a href="#" class="suggest-row" @click.prevent="$emit('pick', sg)"><PlayerSuggestRow :player="sg" /></a>
          </li>
        </ul>
      </div>
      <div class="ppb-foot">
        <p v-if="lookupError" class="planner-error">{{ lookupError }} You can still plan without a name.</p>
        <slot v-else name="hint">
          <p v-if="lookingUp" class="pt-hint">Loading stats…</p>
          <p v-else class="pt-hint">Press Enter to load a player<template v-if="player"> · <button class="btn-text" type="button" @click="$emit('cancel')">Cancel</button></template></p>
        </slot>
        <div v-if="$slots.account" class="ppb-foot-account"><slot name="account" /></div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import MyPlayerPicker from '@/components/MyPlayerPicker.vue'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { sameName } from '@/utils/sameName'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import RecentPlayers from '@/components/RecentPlayers.vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatNum } from '@/utils/planner'
import { formatRelative } from '@/utils/time'
import { vTabComplete } from '@/directives/tabComplete'

// The "who is this plan for" box: the loaded player, or a name search. All the state lives in the page.
const props = defineProps({
  player: { type: Object, default: null },
  editing: { type: Boolean, default: false },
  username: { type: String, default: '' },
  lookingUp: { type: Boolean, default: false },
  lookupError: { type: String, default: '' },
  suggestions: { type: Array, default: () => [] },
  showRecent: { type: Boolean, default: false },
  placeholder: { type: String, default: 'Enter your OSRS username' },
  popover: { type: Boolean, default: true },
  compact: { type: Boolean, default: false },
})
const emit = defineEmits(['update:username', 'submit', 'change', 'cancel', 'pick', 'focus', 'blur'])

// Change opens the shared "who are you" picker: choosing a player there makes them the visitor's own across the whole site. A box that belongs to one
// plan (`popover` off) keeps the plain behaviour, since changing a plan's player is not changing who you are.
const { ownName } = useMyPlayer()
const picking = ref(false)
const asking = ref(false)
const nameInput = ref(null)
async function ask() {
  asking.value = true
  await nextTick()
  nameInput.value?.focus()
}
const isMe = computed(() => props.popover && !!props.player && !!ownName.value && (sameName(props.player.displayName, ownName.value) || sameName(props.player.username, ownName.value)))
const viewingOther = computed(() => props.popover && !!props.player && !!ownName.value && !sameName(props.player.displayName, ownName.value) && !sameName(props.player.username, ownName.value))
function change() {
  if (props.popover) picking.value = !picking.value
  else emit('change')
}
function other() {
  picking.value = false
  emit('change')
}
// Loads the visitor's own player again through the page's usual path (the name goes in the box, then it submits).
function backToMe() {
  emit('update:username', ownName.value)
  emit('submit')
}
</script>
