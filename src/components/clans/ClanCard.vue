<template>
  <RouterLink class="ccd" :to="{ name: 'clan', params: { slug: clan.slug } }">
    <span class="ccd-top">
      <span class="ccd-faces" aria-hidden="true">
        <span v-for="m in clan.topMembers" :key="m.username" class="ccd-face" :class="{ 'tav-face-ring': colours(m.username) }" :style="colours(m.username)"><PlayerAvatar :name="m.username" /></span>
        <span v-if="!clan.topMembers.length" class="ccd-face is-empty" />
      </span>
      <span class="ccd-tags">
        <i v-if="clan.role" class="cn-tag is-mine">{{ ROLE_LABELS[clan.role] }}</i>
        <i v-if="running" class="cn-tag is-live">Competition on</i>
        <i v-else-if="isNew" class="cn-tag">New</i>
      </span>
    </span>
    <b class="ccd-name">{{ clan.name }}</b>
    <span class="ccd-desc">{{ clan.description || 'No description yet.' }}</span>
    <span v-if="leader" class="ccd-lead">Led by <b>{{ leader.displayName }}</b> <span class="is-gain">+{{ formatXp(leader.weekGain) }}</span></span>
    <span class="ccd-foot">
      <span class="ccd-stats">
        <span><b>{{ clan.memberCount }}</b> {{ clan.memberCount === 1 ? 'member' : 'members' }}</span>
        <span :class="{ 'is-gain': clan.weekGain > 0 }"><b>{{ clan.weekGain > 0 ? `+${formatXp(clan.weekGain)}` : '-' }}</b> this week</span>
      </span>
      <span class="ccd-go">
        <template v-if="clan.role">Open</template>
        <template v-else-if="clan.acceptingRequests">Ask to join</template>
        <template v-else>View</template>
        <i aria-hidden="true">→</i>
      </span>
    </span>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useWornThemes } from '@/composables/useWornThemes'
import { formatXp } from '@/utils/osrsSkills'

// One clan in the directory on the Clans page: who is in it, how it is doing this week, and what you can do about it.
const ROLE_LABELS = { owner: 'Owner', mod: 'Moderator', member: 'Member' }
const props = defineProps({ clan: { type: Object, required: true } })

const running = computed(() => props.clan.competitions.some((x) => x.status === 'running'))
// A clan counts as new for its first two weeks.
const isNew = computed(() => Date.now() - new Date(props.clan.createdAt).getTime() < 14 * 86_400_000)
// The member who gained the most this week, when anyone did.
const leader = computed(() => (props.clan.topMembers?.[0]?.weekGain > 0 ? props.clan.topMembers[0] : null))
const { colours } = useWornThemes()
</script>
