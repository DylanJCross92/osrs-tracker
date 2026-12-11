<template>
  <section id="wrapped" class="dsc-sec" aria-labelledby="dsc-wrapped-h">
    <div class="dsc-sec-head"><h2 id="dsc-wrapped-h">Impressive years</h2></div>
    <p class="dsc-about">The standout {{ year }} Wrappeds so far. Open one to watch their year.</p>

    <div v-if="!data && !failed" class="dsc-wraps dsc-sk" aria-busy="true" aria-label="Loading the standout years">
      <div v-for="i in 4" :key="i" class="dsc-wr" />
    </div>
    <p v-else-if="failed" class="dsc-problem">We couldn’t load the standout years. <button type="button" class="btn btn-ghost" @click="load">Try again</button></p>
    <div v-else-if="data.cards.length" class="dsc-wraps">
      <article v-for="c in data.cards" :key="c.key" class="dsc-wr" :class="`is-${c.key}`">
        <span class="dsc-wr-who">
          <span class="dsc-wr-av"><PlayerAvatar :name="c.username" /></span>
          <RouterLink :to="{ name: 'playerDetail', params: { username: c.username } }" @click="visit">{{ c.displayName }}</RouterLink>
        </span>
        <span class="dsc-wr-label">{{ c.label }}</span>
        <span class="dsc-wr-value">{{ c.key === 'xp' ? `+${formatXp(c.value)}` : c.value.toLocaleString('en-US') }}</span>
        <small>{{ c.unit }} in {{ data.year }}<template v-if="c.topSkill"> · mostly {{ c.topSkill }}</template></small>
        <span class="dsc-months" aria-hidden="true"><i v-for="(m, i) in c.months" :key="i" :style="{ height: `${Math.max(Math.round((m / Math.max(...c.months, 1)) * 100), 4)}%` }" /></span>
        <RouterLink class="dsc-watch" :to="{ name: 'wrapped', params: { username: c.username } }" :aria-label="`Watch ${c.displayName}'s year`" @click="open('highlight')"><span aria-hidden="true">▶</span> Watch their year</RouterLink>
      </article>
    </div>

    <div class="dsc-wrapcta">
      <div>
        <b>Your {{ year }}, in one story</b>
        <small>XP, new 99s, best day and streak. Free, no sign-up.</small>
      </div>
      <RouterLink class="btn btn-primary" :to="mine" @click="open('your_own')">See your {{ year }} Wrapped →</RouterLink>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { playersApi } from '@/api/players'
import { formatXp } from '@/utils/osrsSkills'
import { wrappedSeason } from '@/utils/wrapped'
import { track } from '@/utils/analytics'

// `username`: the player on the rank card, whose own year the banner opens.
const props = defineProps({ username: { type: String, default: '' } })
const season = wrappedSeason().year
const data = ref(null)
const failed = ref(false)
const year = computed(() => data.value?.year || season)
const mine = computed(() => (props.username ? { name: 'wrapped', params: { username: props.username } } : { name: 'wrappedLanding' }))

async function load() {
  failed.value = false
  try {
    data.value = await playersApi.discoverWrapped()
  } catch {
    failed.value = true
  }
}
onMounted(load)
const open = (from) => track('discover_wrapped_click', { from })
const visit = () => track('discover_profile_visit', { section: 'wrapped' })
</script>
