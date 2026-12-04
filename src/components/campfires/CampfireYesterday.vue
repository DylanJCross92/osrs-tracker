<template>
  <!-- How yesterday ended: who kept the biggest fire, a picture of it to share, and the fires that came next -->
  <section class="cf-yday" aria-label="Yesterday">
    <div class="cf-yday-head">
      <h2>{{ mine ? 'You won yesterday' : 'Yesterday’s winner' }}</h2>
      <small>{{ winnerDate(yesterday.day) }}</small>
    </div>

    <div class="cf-win">
      <component :is="top.keeper ? 'RouterLink' : 'span'" class="cf-win-face" v-bind="top.keeper ? { to: profile(top.keeper), tabindex: -1, 'aria-hidden': 'true' } : {}">
        <span class="cf-ava"><PlayerAvatar v-if="top.keeper" :name="top.keeper.username" /><FlameIcon v-else /></span>
        <CampFire class="cf-win-fire" :size="30" stage="campfire" />
      </component>
      <div class="cf-win-who">
        <button type="button" class="cf-link cf-win-skill" @click="$emit('choose', top.skill)"><img :src="skillIconSrc(top.skill)" alt="" width="16" height="16" />{{ top.skill }} burned biggest</button>
        <RouterLink v-if="top.keeper" class="cf-win-name" :to="profile(top.keeper)">{{ top.keeper.displayName }}</RouterLink>
        <b v-else class="cf-win-name">{{ formatXp(top.xp) }} XP</b>
        <p v-if="top.keeper"><em>+{{ formatXp(top.keeper.gain) }}</em> of its {{ formatXp(top.xp) }} XP</p>
      </div>
    </div>

    <button type="button" class="cf-win-share" @click="$emit('share', top.skill)"><ShareIcon name="share" />{{ mine ? 'Share your win' : 'Share the winner' }}</button>

    <ol v-if="next.length" class="cf-next" aria-label="The next biggest fires">
      <li v-for="(f, i) in next" :key="f.skill">
        <span class="cf-next-place">{{ ordinal(i + 2) }}</span>
        <button type="button" class="cf-link" @click="$emit('choose', f.skill)"><img :src="skillIconSrc(f.skill)" alt="" width="16" height="16" />{{ f.skill }}</button>
        <RouterLink v-if="f.keeper" :to="profile(f.keeper)">{{ f.keeper.displayName }}</RouterLink>
        <span class="cf-next-xp">{{ formatXp(f.xp) }}</span>
      </li>
    </ol>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import FlameIcon from '@/components/campfires/FlameIcon.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { winnerDate } from '@/utils/campfireRecap'
import { ordinal } from '@/utils/competitionRecord'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  // { day, fires: [{ skill, xp, count, keeper }] }, the biggest first.
  yesterday: { type: Object, required: true },
  // The viewer's own player, if they have chosen one.
  me: { type: String, default: '' },
})
defineEmits(['choose', 'share'])
const top = computed(() => props.yesterday.fires[0])
const next = computed(() => props.yesterday.fires.slice(1))
const mine = computed(() => Boolean(props.me) && top.value.keeper?.username.toLowerCase() === props.me.toLowerCase())
const profile = (keeper) => ({ name: 'playerDetail', params: { username: keeper.username } })
</script>
