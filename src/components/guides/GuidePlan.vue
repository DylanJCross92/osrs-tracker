<template>
  <section class="gp" :aria-label="plan.kind === 'run' ? 'Your run' : 'Your path'">
    <!-- Farming: which run -->
    <div v-if="plan.kind === 'run'" class="gp-picks" role="radiogroup" aria-label="Which run">
      <button v-for="r in guide.routes" :key="r.id" type="button" role="radio" :aria-checked="r.id === modelValue" :class="{ on: r.id === modelValue }" @click="$emit('update:modelValue', r.id)">
        <b>{{ r.name }}</b>
        <small>{{ r.short }}</small>
      </button>
    </div>

    <p class="gp-lead">{{ plan.kind === 'run' ? plan.route.blurb : `From level ${startLevel} to 99, the ${guide.noun || 'spot'} that gives the most XP at each stage.` }}</p>

    <dl v-if="plan.kind === 'run' && plan.summary.patches" class="gp-sum">
      <div><dt>Stops</dt><dd>{{ plan.steps.length }}</dd></div>
      <div><dt>Patches</dt><dd>{{ plan.summary.patches }}</dd></div>
      <div><dt>XP a run</dt><dd class="gp-xp">{{ formatNum(Math.round(plan.summary.xp)) }}</dd></div>
      <div v-if="plan.summary.gp"><dt>GP a run</dt><dd :class="plan.summary.gp.best >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGpRange([Math.round(plan.summary.gp.worst), Math.round(plan.summary.gp.best)]) }}</dd></div>
    </dl>

    <p v-if="toConfirm.length" class="gp-heads-up">
      <b>{{ toConfirm.length }} {{ toConfirm.length === 1 ? 'stop needs' : 'stops need' }} an answer from you:</b>
      <template v-for="(s, i) in toConfirm" :key="s.number"><a :href="`#gp-step-${s.number}`" @click.prevent="jump(s)">{{ s.title }}</a><template v-if="i < toConfirm.length - 1">, </template></template>.
      TickGains cannot see quests or diaries from the hiscores, so say below whether you have them.
    </p>

    <!-- A spot picked on the map that is not one of the steps -->
    <section v-if="otherView && plan.kind === 'run'" class="gp-other" aria-live="polite">
      <button type="button" class="gp-close" aria-label="Close" @click="$emit('select', otherView.spot.id)">&times;</button>
      <p class="gp-other-lead">Not one of the steps below</p>
      <GuideSpotDetail :view="otherView" :level="level" />
    </section>

    <h3 v-if="plan.kind === 'path' && plan.steps.length" class="gp-sec">Best methods</h3>
    <ol class="gp-steps">
      <template v-for="s in plan.list" :key="s.id">
      <!-- A stop that is not open yet: kept in its place, one quiet line saying why -->
      <li v-if="s.later" class="gp-step is-later" :class="{ on: s.spot.id === selected }">
        <span class="gp-n" aria-hidden="true"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2" /></svg></span>
        <button type="button" class="gp-later" :aria-label="`${s.spot.name}, not open yet: ${s.why}`" @click="$emit('select', s.spot.id)">
          <span class="gp-title">{{ s.spot.name }}</span>
          <span class="gp-why">{{ s.why }}</span>
        </button>
        <!-- opened: the details unfold right here, under the stop -->
        <GuideSpotDetail v-if="s.spot.id === selected && detail" class="gp-later-detail" :view="detail" :level="level" />
      </li>
      <li v-else :id="`gp-step-${s.number}`" class="gp-step" :class="[`is-${s.state}`, { on: s.spot.id === selected }]">
        <span class="gp-n" aria-hidden="true">{{ s.number }}</span>
        <div class="gp-card">
          <button type="button" class="gp-head" :aria-expanded="s.spot.id === selected" @click="$emit('select', s.spot.id)">
            <span class="gp-title">{{ s.title }}</span>
            <span v-if="s.when" class="gp-when">{{ s.when }}</span>
            <span class="gp-chip" :class="`is-${s.state}`">{{ s.state === 'open' ? 'Ready' : 'Check what it needs' }}</span>
          </button>

          <dl class="gp-do">
            <div v-for="d in s.doing" :key="d.label + d.text" :class="{ 'is-locked': d.locked }">
              <dt>{{ d.label }}</dt>
              <dd>{{ d.text }}<small v-if="d.xp"> · {{ formatNum(d.xp) }} XP</small></dd>
            </div>
            <div v-if="s.reach.length">
              <dt>Get there</dt>
              <dd>{{ s.reach[0] }}</dd>
            </div>
          </dl>

          <div v-if="needs(s).length" class="gp-needs">
            <h4>Before you go</h4>
            <RequirementList :items="needs(s)" :method-name="s.title" />
          </div>
          <p v-if="met(s).length" class="gp-met">You meet: {{ met(s).join(', ') }}.</p>

          <div v-if="s.spot.id === selected" class="gp-more">
            <template v-if="s.reach.length > 1">
              <h4>Other ways to get there</h4>
              <ul>
                <li v-for="r in s.reach.slice(1)" :key="r">{{ r }}</li>
              </ul>
            </template>
            <p v-if="s.note" class="gp-note">{{ s.note }}</p>
            <a class="gp-wiki" :href="wikiUrl(s.title)" target="_blank" rel="noopener noreferrer">{{ s.title }} on the OSRS Wiki ↗</a>
          </div>
          <button v-else type="button" class="gp-show" @click="$emit('select', s.spot.id)">Show on the map<span v-if="s.reach.length > 1 || s.note"> and more</span></button>
        </div>
      </li>
      </template>
    </ol>

    <!-- Every other place that trains this skill, which the pins on the map show too -->
    <section v-if="plan.kind === 'path' && others.length" class="gp-others" aria-labelledby="gp-others-h">
      <h3 id="gp-others-h" class="gp-sec">Other methods</h3>
      <ul>
        <li v-for="v in others" :key="v.spot.id" :class="[`is-${v.state}`, { on: v.spot.id === selected }]">
          <button type="button" class="gp-oth" :aria-expanded="v.spot.id === selected" @click="$emit('select', v.spot.id)">
            <span class="gp-oth-main">
              <b>{{ v.spot.name }}</b>
              <small>{{ ways(v) }}</small>
            </span>
            <span class="gp-oth-state">{{ stateText(v) }}</span>
          </button>
          <GuideSpotDetail v-if="v.spot.id === selected" class="gp-later-detail" :view="v" :level="level" />
        </li>
      </ul>
    </section>

    <p v-if="!plan.steps.length" class="gp-empty">Nothing here opens at this level yet. These are the stops, and what each needs.</p>

    <p v-if="plan.kind === 'run'" class="gd-fine">An order worked out by where things are, not a proven fastest. Run the stops in whatever order your teleports suit.</p>
    <p v-else class="gd-fine">By XP an hour only. Other {{ guide.noun === 'course' ? 'courses' : 'spots' }} may suit you better for gp, effort{{ guide.noun === 'course' ? ' or marks of grace' : ' or what you are carrying' }}.</p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import GuideSpotDetail from '@/components/guides/GuideSpotDetail.vue'
import RequirementList from '@/components/planner/RequirementList.vue'
import { wikiUrl } from '@/data/methodLocations'
import { MET, UNMET } from '@/utils/requirements'
import { formatGpRange, formatNum } from '@/utils/planner'

// The plan of a guide as a list of steps to follow in order: where to go, what to do there, how to get there, and what it needs first (with the same
// "I have this" answers as the planner). Choosing a step shows it on the map; a spot picked on the map that is not a step opens above the list.
const props = defineProps({
  guide: { type: Object, required: true },
  plan: { type: Object, required: true },
  modelValue: { type: String, default: '' },
  level: { type: Number, required: true },
  startLevel: { type: Number, default: 1 },
  selected: { type: String, default: '' },
  otherView: { type: Object, default: null },
  // The view of the picked spot, for a stop that is not open yet to unfold in place.
  detail: { type: Object, default: null },
  // The spots of a path guide that are not one of its best methods: the pins for other ways to train.
  others: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:modelValue', 'select'])

// What still needs something from the player (everything but the requirements they already meet), and what they meet.
const needs = (s) => s.items.filter((i) => i.status !== MET && i.req.kind !== 'note' && i.status !== 'info')
const met = (s) => s.items.filter((i) => i.status === MET).map((i) => i.req.label)
// The ways to train at a place, and where it stands for this player (what is missing when it is not open yet).
const ways = (v) => v.ways.map((w) => w.method?.name).filter(Boolean).join(', ')
const stateText = (v) => (v.state === 'open' ? 'Ready' : v.state === 'unconfirmed' ? 'Check what it needs' : `Needs ${v.items.filter((i) => i.status === UNMET).map((i) => i.req.label).join(', ') || 'more'}`)
const toConfirm = computed(() => props.plan.steps.filter((s) => s.state === 'unconfirmed'))

function jump(s) {
  emit('select', s.spot.id)
  document.getElementById(`gp-step-${s.number}`)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
}
</script>
