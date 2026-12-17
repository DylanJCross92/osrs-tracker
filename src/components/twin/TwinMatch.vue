<template>
  <article class="tm">
    <!-- The two of them, face to face -->
    <header class="tm-hero">
      <span class="tw-stamp">{{ lonely ? 'One of a kind' : 'Twin found' }}</span>
      <div class="tm-versus">
        <div class="tm-side is-a"><span class="tw-face"><PlayerAvatar :name="d.player.displayName" /></span><b>{{ d.player.displayName }}</b></div>
        <div class="tm-venn">
          <TwinVenn :name-a="d.player.displayName" :name-b="d.twin.displayName" :score="d.match.score" :show-names="false" @landed="burst++" />
          <TwinConfetti :burst="lonely ? 0 : burst" />
        </div>
        <div class="tm-side is-b"><span class="tw-face"><PlayerAvatar :name="d.twin.displayName" /></span><b>{{ d.twin.displayName }}</b></div>
      </div>
      <h1 v-if="lonely">{{ isMine ? 'You are' : `${d.player.displayName} is` }} <span>one of a kind</span></h1>
      <h1 v-else-if="isMine">Meet your twin, <span>{{ d.twin.displayName }}</span></h1>
      <h1 v-else><span>{{ d.twin.displayName }}</span> is {{ d.player.displayName }}'s twin</h1>
      <p class="tm-lead">{{ lead }}</p>
      <p v-if="!lonely && d.nickname.skill" class="tm-nick">{{ d.nickname.name }}</p>
      <ol class="tm-ladder" aria-label="Twin tier">
        <li v-for="(s, i) in TIER_STEPS" :key="s.key" :class="{ on: i <= tierIndex, here: i === tierIndex }" :style="{ '--i': i }"><i /><span>{{ s.label }}</span></li>
      </ol>
      <div class="tw-actions"><slot name="actions" /></div>
    </header>

    <!-- The race: drag through time -->
    <section v-if="hasRace" v-reveal="'race'" class="tm-sec" :class="{ in: seen.race }">
      <p class="tm-eyebrow">Round one</p>
      <h2>The race</h2>
      <p class="tm-sub">Both accounts on one clock, from their first day to their latest. Press play, or drag the slider to go through time yourself.</p>
      <TwinRaceTrack v-if="seen.race" :chart="d.chart" :name-a="d.player.displayName" :name-b="d.twin.displayName" :verdict="raceNote" />
    </section>

    <!-- The same moves, with the gap between them -->
    <section v-if="d.rows.length" v-reveal="'order'" class="tm-sec" :class="{ in: seen.order }">
      <p class="tm-eyebrow">Round two</p>
      <h2>Same moves, same order</h2>
      <ul class="tm-rows">
        <li v-for="(r, i) in d.rows" :key="r.key" :style="{ '--i': i }">
          <div class="tm-row-main"><b>{{ r.label }}</b><span>{{ r.quip }}</span></div>
          <div class="tm-gap">
            <span class="tm-lag">{{ lagPhrase(r.lag) }}</span>
            <div class="tm-gap-line"><i class="tm-gap-fill" /><i class="tm-dot is-a" /><i class="tm-dot is-b" /></div>
            <div class="tm-gap-dates">
              <span class="is-a"><small>{{ short(d.player.displayName) }}</small>{{ dateLabel(r.a.at) }}<em v-if="r.a.note"> · {{ r.a.note }}</em></span>
              <span class="is-b"><small>{{ short(d.twin.displayName) }}</small>{{ dateLabel(r.b.at) }}<em v-if="r.b.note"> · {{ r.b.note }}</em></span>
            </div>
          </div>
        </li>
      </ul>
    </section>

    <!-- Do they play the same way? -->
    <section v-if="d.style?.a && d.style?.b" v-reveal="'style'" class="tm-sec" :class="{ in: seen.style }">
      <p class="tm-eyebrow">Round three</p>
      <h2>Same kind of player?</h2>
      <p class="tm-sub">{{ styleLine }}</p>
      <div class="tm-style">
        <div v-for="side in styleSides" :key="side.cls" :class="side.cls">
          <small>{{ side.who }}</small>
          <b>{{ side.style.label }}</b>
          <div class="tm-style-bar" aria-hidden="true"><i :style="{ width: seen.style ? `${Math.max(3, side.style.combatPct)}%` : '0%' }" /></div>
          <span>{{ side.style.combatPct }}% of XP in combat · most into {{ side.style.top.skill }}</span>
        </div>
      </div>
      <p v-if="firstLine" class="tm-first" :class="{ same: d.first99.a === d.first99.b }">{{ firstLine }}</p>
    </section>

    <!-- Where they went different ways -->
    <section v-if="d.split.a || d.split.b" v-reveal="'tape'" class="tm-sec" :class="{ in: seen.tape }">
      <p class="tm-eyebrow">Round four</p>
      <h2>Same shape, different road</h2>
      <div class="tm-tape" :class="{ one: !(d.split.a && d.split.b) }">
        <div v-if="d.split.a && d.split.b" class="tm-tape-bar" aria-hidden="true"><i class="is-a" :style="{ flex: d.split.a.diff }" /><i class="is-b" :style="{ flex: d.split.b.diff }" /></div>
        <div class="tm-tape-nums">
          <div v-if="d.split.a" class="is-a">
            <small>{{ isMine ? 'You' : d.player.displayName }} went big on {{ d.split.a.phrase }}</small>
            <b>+<TwinCount v-if="seen.tape" :value="d.split.a.diff" :format="xp" /><template v-else>0</template></b>
            <span>more {{ d.split.a.skill }} XP than {{ d.twin.displayName }}</span>
          </div>
          <div v-if="d.split.b" class="is-b">
            <small>{{ d.twin.displayName }} went big on {{ d.split.b.phrase }}</small>
            <b>+<TwinCount v-if="seen.tape" :value="d.split.b.diff" :format="xp" :delay="500" /><template v-else>0</template></b>
            <span>more {{ d.split.b.skill }} XP than {{ isMine ? 'you' : d.player.displayName }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- A look at what comes next -->
    <section v-if="d.peek" v-reveal="'peek'" class="tm-sec" :class="{ in: seen.peek }">
      <p class="tm-eyebrow">Bonus round</p>
      <h2>Peek at {{ isMine ? 'your' : `${d.player.displayName}'s` }} future</h2>
      <p class="tm-sub"><b>{{ d.peek.who.displayName }}</b> is {{ spanWords(d.peek.aheadDays) }} ahead of {{ isMine ? 'you' : d.player.displayName }}. Flip the cards to see what they did next, in order.</p>
      <ul class="tm-cards">
        <li v-for="(item, i) in d.peek.items" :key="item.title" :style="{ '--i': i }">
          <span class="tw-when">In {{ spanWords(item.inDays) }}</span>
          <button v-if="i > 0 && !peeked.has(i)" class="tw-covered" type="button" @click="peek(i)"><span aria-hidden="true">{{ item.title }}</span><b>Tap to flip</b></button>
          <b v-else class="tw-title" :class="{ pop: i > 0 }">{{ item.title }}</b>
        </li>
      </ul>
    </section>

    <!-- Show it off, and find your own -->
    <section v-reveal="'share'" class="tm-sec" :class="{ in: seen.share }">
      <p class="tm-eyebrow">Your turn</p>
      <h2>Show it off</h2>
      <p class="tm-sub">{{ lonely ? 'Send it to someone who might be your twin.' : 'This is the picture that goes out when you share it.' }}</p>
      <img class="tm-card" :src="cardUrl" :alt="`${d.player.displayName} and ${d.twin.displayName}: ${Math.round(d.match.score)}% match`" width="1200" height="630" loading="lazy">
      <div class="tw-actions is-left"><slot name="actions" /></div>
      <slot name="more" />
    </section>
  </article>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import TwinConfetti from '@/components/twin/TwinConfetti.vue'
import TwinCount from '@/components/twin/TwinCount.vue'
import TwinRaceTrack from '@/components/twin/TwinRaceTrack.vue'
import TwinVenn from '@/components/twin/TwinVenn.vue'
import { formatXp } from '@/utils/osrsSkills'
import { TIER_STEPS, dateLabel, firstNinetyNineLine, lagPhrase, raceTrack, spanWords, styleSentence } from '@/utils/twin'

// The twin match as one page: a face-to-face header, then rounds that play when they scroll into view (the race can be dragged through,
// the future is face-down cards you flip).
const props = defineProps({ data: { type: Object, required: true }, isMine: { type: Boolean, default: false }, cardUrl: { type: String, default: '' } })

const d = computed(() => props.data)
const lonely = computed(() => d.value.match.score < 45)
const tierIndex = computed(() => Math.max(0, TIER_STEPS.findIndex((s) => s.key === d.value.match.tier.key)))
const hasRace = computed(() => !!raceTrack(d.value.chart))
const burst = ref(0)
const peeked = ref(new Set())
const peek = (i) => (peeked.value = new Set([...peeked.value, i]))

// Each round starts playing when it first comes into view (straight away where the browser cannot tell).
const seen = reactive({})
const vReveal = {
  mounted(el, binding) {
    if (typeof IntersectionObserver === 'undefined') {
      seen[binding.value] = true
      return
    }
    el._watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          seen[binding.value] = true
          el._watch.disconnect()
        }
      },
      { threshold: 0.12 },
    )
    el._watch.observe(el)
  },
  unmounted(el) {
    el._watch?.disconnect()
  },
}

const xp = (n) => formatXp(Math.round(n))
const short = (n) => (n.length > 11 ? `${n.slice(0, 10)}…` : n)
const youName = computed(() => (props.isMine ? 'You' : d.value.player.displayName))
const styleLine = computed(() => styleSentence(d.value.style?.a, d.value.style?.b, youName.value, d.value.twin.displayName))
const firstLine = computed(() => firstNinetyNineLine(d.value.first99, youName.value, d.value.twin.displayName))
const styleSides = computed(() => [
  { cls: 'is-a', who: youName.value, style: d.value.style.a },
  { cls: 'is-b', who: d.value.twin.displayName, style: d.value.style.b },
])
const raceNote = computed(() => {
  const lag = d.value.match.lag
  if (Math.abs(lag) <= 1) return 'A photo finish: they kept pace almost to the day.'
  const you = props.isMine ? 'You' : d.value.player.displayName
  const twin = d.value.twin.displayName
  return lag > 0 ? `${you} reached the same milestones ${spanWords(lag)} before ${twin}.` : `${twin} reached the same milestones ${spanWords(lag)} before ${props.isMine ? 'you' : d.value.player.displayName}.`
})
const lead = computed(() => {
  const x = d.value
  const you = props.isMine ? 'you' : x.player.displayName
  const your = props.isMine ? 'your' : `${x.player.displayName}'s`
  if (lonely.value) return `Nobody has grown quite like ${you}. The nearest is ${x.twin.displayName}, at ${Math.round(x.match.score)}%.`
  const lag = x.match.lag
  const gap = Math.abs(lag) <= 1 ? `${x.twin.displayName} kept pace with ${you} almost to the day.` : `${x.twin.displayName} hit the same milestones as ${you}, about ${spanWords(lag)} ${lag > 0 ? 'later' : 'earlier'}.`
  return x.asked ? gap : `${gap} Out of ${(x.match.pool - 1).toLocaleString('en-US')} other tracked players, nobody follows ${your} path more closely.`
})
</script>
