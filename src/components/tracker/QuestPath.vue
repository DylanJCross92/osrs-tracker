<template>
  <section class="qp" aria-label="Quest path">
    <!-- Nothing chosen yet: one line to pick the quest to aim for -->
    <div v-if="!path" class="qp-pick">
      <span class="qp-pick-text"><QuestScrollIcon :size="22" /><span><b>Plan a route to a quest</b><small>The quests and levels to do first, in order.</small></span></span>
      <TrackerSearch v-model="search" :items="items" placeholder="Pick the quest you want" aria-label="Pick the quest you want to plan a route to" @pick="choose" />
      <!-- Or the whole cape: every quest in one route. A hairline sets it apart; no second box. -->
      <div v-if="capeLeft && cape" class="qp-cape">
        <span class="qp-cape-icon" aria-hidden="true"><QuestScrollIcon :size="22" /></span>
        <span class="qp-cape-text">
          <b>Or plan the whole quest cape</b>
          <small>Every quest in one route, easiest first · {{ cape.questsTotal - cape.questsDone }} {{ cape.questsDone ? 'to go' : 'quests' }} · about {{ formatTimeRange(cape.timeLeft, { round: true }) }}</small>
        </span>
        <button type="button" class="btn btn-ghost qp-cape-go" @click="choose({ value: QUEST_CAPE })">Plan the cape<span aria-hidden="true">→</span></button>
      </div>
    </div>

    <template v-else>
      <header class="qp-head">
        <div class="qp-title">
          <span class="qp-eyebrow">Your route</span>
          <h3>{{ path.name }}</h3>
        </div>
        <div class="qp-acts">
          <button type="button" class="qp-act" :aria-expanded="changing" @click="changing = !changing">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></svg>
            {{ changing ? 'Cancel' : 'Change quest' }}
          </button>
          <button type="button" class="qp-act is-remove" title="Removes this route. The quests you ticked stay ticked." @click="clear">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Remove route
          </button>
        </div>
      </header>
      <TrackerSearch v-if="changing" v-model="search" :items="items" placeholder="Pick another quest" aria-label="Pick another quest to plan a route to" @pick="choose" />

      <div class="qp-prog">
        <div class="qp-stat"><span><b>{{ path.questsDone }}</b> of {{ path.questsTotal }} quests</span><i class="qp-bar" aria-hidden="true"><s :style="{ width: `${pct(path.questsDone, path.questsTotal)}%` }" /></i></div>
        <div class="qp-stat"><span><b>{{ path.levelsMet }}</b> of {{ path.levelsTotal }} levels</span><i class="qp-bar" aria-hidden="true"><s :style="{ width: `${pct(path.levelsMet, path.levelsTotal)}%` }" /></i></div>
        <div class="qp-stat qp-time"><span><b>{{ formatTimeRange(path.timeLeft, { round: true }) || '0 min' }}</b> left</span><i class="qp-bar" aria-hidden="true"><s :style="{ width: `${pct(path.timeTotal.avg - path.timeLeft.avg, path.timeTotal.avg)}%` }" /></i></div>
      </div>
      <p class="qp-timenote">Times run from the fastest, if you know the quest, to an average first run. Training the levels is not counted.</p>

      <p v-if="path.complete" class="qp-done"><span aria-hidden="true">✓</span> Every quest on this route is done.</p>
      <ol v-else class="qpl" aria-label="Quests in order">
        <li v-for="s in path.steps" :key="s.slug" class="qpl-stop" :class="{ now: path.next?.slug === s.slug, done: s.done }">
          <span class="qpl-dot" aria-hidden="true" />
          <div class="qpl-level"><b>Step {{ path.steps.indexOf(s) + 1 }}</b><small>{{ s.slug === path.target ? 'the goal' : `of ${path.questsTotal}` }}</small></div>
          <div class="qpl-card" :class="{ open: openSlug === s.slug }">
            <button type="button" class="qpl-head" :aria-expanded="openSlug === s.slug" :aria-controls="`qpl-${s.slug}`" @click="openSlug = openSlug === s.slug ? '' : s.slug">
              <span class="qpl-main">
                <span class="qpl-name">{{ s.name }}<em v-if="path.next?.slug === s.slug" class="qpl-badge">Do this now</em></span>
                <small class="qpl-meta">{{ s.done ? 'Done' : metaLine(s) }}</small>
              </span>
              <span class="qpl-side">
                <span v-if="s.time.avg" class="qpl-time">{{ formatTimeRange(s.time) }}</span>
                <span class="qpl-state" :class="stateOf(s).kind">{{ stateOf(s).text }}</span>
              </span>
              <svg class="qpl-chev" :class="{ open: openSlug === s.slug }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
            <div v-if="openSlug === s.slug" :id="`qpl-${s.slug}`" class="qpl-body">
              <dl v-if="facts(s).length" class="prs-facts">
                <div v-for="f in facts(s)" :key="f.label"><dt>{{ f.label }}</dt><dd>{{ f.value }}</dd></div>
              </dl>
              <div v-if="!s.done" class="qpl-train">
                <h4>Train first</h4>
                <ul v-if="s.needs.length" class="qp-needs" :aria-label="`Levels before ${s.name}`">
                  <li v-for="n in s.needs" :key="n.skill">
                    <button type="button" class="qp-lvl" :class="{ met: n.met }" :disabled="n.have != null && n.have >= n.level" :aria-pressed="n.met" :title="levelTitle(n)" @click="tick(`${n.skill}:${n.level}`, !n.met)">
                      <img :src="skillIconSrc(n.skill)" :alt="n.skill" width="18" height="18" />
                      <b>{{ n.level }}</b><span>{{ n.skill }}</span>
                      <em v-if="n.met" aria-hidden="true">✓</em>
                      <small v-else-if="n.have != null">{{ n.level - n.have }} to go</small>
                    </button>
                  </li>
                </ul>
                <p v-else class="qp-none">No training needed.</p>
              </div>
              <div class="qpl-actions">
                <button v-if="!s.done" type="button" class="btn btn-primary" @click="toggle(s, true)">I have done this quest</button>
                <button v-else type="button" class="btn btn-ghost" @click="toggle(s, false)">Mark as not done</button>
                <button type="button" class="btn-text" @click="detailSlug = s.slug">Quest details →</button>
              </div>
            </div>
          </div>
        </li>
      </ol>
      <PlanLevels v-if="!path.complete" :req="req" kind="quest" :name="`${path.name} levels`" />
    </template>

    <!-- The quest's details over the page, so the route stays where it is -->
    <Teleport to="body">
      <div v-if="detail" class="modal-overlay qpm-overlay" @pointerdown.self="detailSlug = ''" @keydown.esc="detailSlug = ''">
        <div class="modal-card qpm-card" role="dialog" aria-modal="true" :aria-label="detail.name">
          <div class="share-modal-header">
            <span class="qpm-kicker">Quest</span>
            <button class="btn-text" type="button" aria-label="Close" @click="detailSlug = ''">✕</button>
          </div>
          <QuestDetail :r="detail" @toggle="(v) => toggle(detail, v)" @route="detailSlug = ''" />
        </div>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { useQuestRows } from '@/composables/useQuestRows'
import { useQuestPath } from '@/composables/useQuestPath'
import { QUEST_TYPES } from '@/data/questList'
import { QUEST_CAPE } from '@/data/quests'
import { useQuestPathState } from '@/composables/useQuestPathState'
import { buildQuestPath, formatTimeRange } from '@/utils/questPath'
import { questRequirements } from '@/utils/requirementPlan'
import { skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { useToast } from '@/composables/useToast'
import TrackerSearch from '@/components/tracker/TrackerSearch.vue'
import QuestDetail from '@/components/tracker/QuestDetail.vue'
import PlanLevels from '@/components/tracker/PlanLevels.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'

// A route to one quest: the quests to finish first in order, each with the levels to train before it, all tickable. Quests tick off in the tracker's own
// list (so they count everywhere); levels tick themselves from the loaded player's stats, or by hand without one.
const { confirmations, setQuestDone } = useRequirements()
const { rows } = useQuestRows()
const { target, setTarget, clear: stop, tick } = useQuestPath()

const { showToast } = useToast()
const search = ref('')
const openSlug = ref('')
const detailSlug = ref('')
const changing = ref(false)

const { path } = useQuestPathState()
// One step is open at a time, like the planner's route: the one to do now until another is opened.
watch(() => path.value?.next?.slug, (slug) => (openSlug.value = slug || ''), { immediate: true })
const req = computed(() => questRequirements(target.value, confirmations.value))
const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)

// Any quest that has something to do first is worth a route; one with nothing before it is not.
// The whole cape as a route, for its size and time in the box above. Only worked out while no route is chosen.
const cape = computed(() => (path.value ? null : buildQuestPath(QUEST_CAPE, { done: new Set(rows.value.filter((r) => r.done).map((r) => r.slug)) })))
const capeLeft = computed(() => rows.value.some((r) => !r.done && r.type !== 'MQ'))
const items = computed(() => [
  ...(capeLeft.value ? [{ label: 'Quest cape', value: QUEST_CAPE, sub: 'Every quest' }] : []),
  ...rows.value
    .filter((r) => !r.done && r.info && (r.prereq.length || Object.keys(r.info.reqs || {}).length))
    .map((r) => ({ label: r.name, value: r.slug, sub: [QUEST_TYPES[r.type], r.info?.difficulty].filter(Boolean).join(' · ') })),
])

function choose(item) {
  setTarget(item.value)
  search.value = ''
  changing.value = false
  track('quest_path_set')
}
function clear() {
  stop()
  changing.value = false
  showToast('Route removed. The quests you ticked stay ticked.')
  track('quest_path_cleared')
}
function toggle(step, checked) {
  setQuestDone(step.name, checked)
  track('quest_tracker_toggled', { enabled: checked, from: 'path' })
}
const rowOf = computed(() => new Map(rows.value.map((r) => [r.slug, r])))
const detail = computed(() => (detailSlug.value ? rowOf.value.get(detailSlug.value) || null : null))
// The line under a quest's name: what to train before it.
const metaLine = (s) => (s.needs.length ? `Train ${s.needs.map((n) => `${n.level} ${n.skill}`).join(', ')}` : 'No training needed') + (s.qpReq ? ` · ${s.qpReq} quest points` : '')
// How far along its levels are, on the right of the card.
function stateOf(s) {
  if (s.done) return { kind: 'is-ready', text: 'Done ✓' }
  const left = s.needs.filter((n) => !n.met).length
  if (!s.needs.length || !left) return { kind: 'is-ready', text: s.ready || !s.needs.length ? 'Ready' : 'Levels met' }
  return { kind: 'is-train', text: `${left} to train` }
}
// The quest's own facts, in the same small grid as a route step in the planner.
function facts(s) {
  const r = rowOf.value.get(s.slug)
  const info = r?.info
  if (!info) return []
  return [
    info.difficulty && { label: 'Difficulty', value: info.difficulty },
    s.time.avg && { label: 'Time', value: formatTimeRange(s.time) },
    info.qp && { label: 'Quest points', value: String(info.qp) },
    r.xpText && { label: 'XP reward', value: r.xpText },
  ].filter(Boolean)
}
const levelTitle = (n) => (n.have != null && n.have >= n.level ? `You are level ${n.have}` : n.have != null ? `You are level ${n.have}. Click to tick it off by hand` : n.met ? 'Ticked off. Click to undo' : 'Click to tick off')
</script>
