<template>
  <section class="qp" :class="{ 'qp-embedded': embedded }" aria-label="Quest path">
    <template v-if="path">
      <header class="qp-head">
        <div class="qp-title">
          <span class="qp-eyebrow">Quest goal</span>
          <h3>{{ path.name }}</h3>
        </div>
        <div class="qp-acts">
          <button v-if="isGoal" type="button" class="qp-act is-remove" title="Removes this goal. The quests you ticked stay ticked." @click="removeGoal">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Remove goal
          </button>
          <button v-else type="button" class="btn btn-primary qp-add" @click="addGoal">Add to my goals</button>
        </div>
      </header>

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
              <!-- What the quest gives: one item per skill, with the level it takes a loaded player to. -->
              <div v-if="rewards(s).list.length || rewards(s).lamp" class="qpl-rw">
                <div class="qpl-rw-head">
                  <h4>You get</h4>
                  <span v-if="rewards(s).list.length" class="qpl-rw-total"><b>{{ formatXp(rewards(s).total) }}</b> XP in all</span>
                </div>
                <ul v-if="rewards(s).list.length" class="qpl-rw-grid" :aria-label="`XP from ${s.name}`">
                  <li v-for="g in rewards(s).list" :key="g.skill">
                    <img :src="skillIconSrc(g.skill)" :alt="g.skill" width="26" height="26" />
                    <span class="qpl-rw-main"><b>{{ formatXp(g.xp) }} XP</b><small>{{ g.skill }}</small></span>
                    <span v-if="g.change" class="qpl-rw-lvl" :class="{ up: g.change.gain > 0 }">
                      <template v-if="g.change.gain > 0">Level {{ g.change.from }} <span aria-hidden="true">→</span> <b>{{ g.change.to }}</b></template>
                      <template v-else-if="g.change.to >= 99">Level {{ g.change.from }}, maxed</template>
                      <template v-else>{{ g.change.pct }}% to level {{ g.change.to + 1 }}</template>
                    </span>
                  </li>
                </ul>
                <p v-if="rewards(s).lamp" class="qpl-rw-lamp"><span aria-hidden="true">✦</span> Also an XP lamp. You choose its skill, so it is not counted here.</p>
              </div>
              <div v-if="!s.done" class="qpl-train">
                <h4>Train first</h4>
                <ul v-if="s.needs.length" class="qp-needs" :aria-label="`Levels before ${s.name}`">
                  <li v-for="n in s.needs" :key="n.skill">
                    <button type="button" class="qp-lvl" :class="{ met: n.met }" :disabled="n.have != null && n.have >= n.level" :aria-pressed="n.met" :title="levelTitle(n)" @click="tick(`${n.skill}:${n.level}`, !n.met)">
                      <img :src="skillIconSrc(n.skill)" :alt="n.skill" width="18" height="18" />
                      <b v-if="n.have != null"><span class="qp-lvl-now">{{ n.have }}</span> / {{ n.level }}</b><b v-else>{{ n.level }}</b><span>{{ n.skill }}</span>
                      <em v-if="n.met" aria-hidden="true">✓</em>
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
    <QuestDetailModal v-if="detail" :r="detail" @close="detailSlug = ''" @toggle="(v) => toggle(detail, v)" />
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useRequirements } from '@/composables/useRequirements'
import { useQuestRows } from '@/composables/useQuestRows'
import { useQuestPath } from '@/composables/useQuestPath'
import { QUEST_TYPES } from '@/data/questList'
import { useQuestPathState } from '@/composables/useQuestPathState'
import { formatTimeRange } from '@/utils/questPath'
import { questRequirements } from '@/utils/requirementPlan'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { useToast } from '@/composables/useToast'
import QuestDetailModal from '@/components/tracker/QuestDetailModal.vue'
import PlanLevels from '@/components/tracker/PlanLevels.vue'

// The full route to one quest goal: the quests to finish first in order, each with the levels to train before it, all tickable. Quests tick off in the
// tracker's own list (so they count everywhere); levels tick themselves from the loaded player's stats, or by hand without one.
// embedded: inside a goal's accordion row, which already names the quest, so no box and no title of its own.
const props = defineProps({ target: { type: String, required: true }, embedded: { type: Boolean, default: false } })
const router = useRouter()
const { confirmations, setQuestDone } = useRequirements()
const { rows, levelChange } = useQuestRows()
const { has, add, remove, tick: tickLevel } = useQuestPath()

const { showToast } = useToast()
const openSlug = ref('')
const detailSlug = ref('')

const { pathFor } = useQuestPathState()
const path = computed(() => pathFor(props.target))
const isGoal = computed(() => has(props.target))
// One step is open at a time, like the planner's route: the one to do now until another is opened.
watch(() => path.value?.next?.slug, (slug) => (openSlug.value = slug || ''), { immediate: true })
const req = computed(() => questRequirements(props.target, confirmations.value))
const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)
const tick = (key, on) => tickLevel(props.target, key, on)

function addGoal() {
  if (add(props.target)) {
    showToast('Added to your quest goals.')
    track('quest_goal_added', { from: 'route' })
  } else showToast('You have as many quest goals as fit. Remove one first.')
}
function removeGoal() {
  remove(props.target)
  showToast('Goal removed. The quests you ticked stay ticked.')
  track('quest_goal_removed')
  router.push({ name: 'quests' })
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
// The XP a quest gives, biggest first, with the level it takes a loaded player to; and whether it also hands out a lamp.
function rewards(s) {
  const info = rowOf.value.get(s.slug)?.info
  const list = Object.entries(info?.rewards || {}).map(([skill, xp]) => ({ skill, xp, change: levelChange(skill, xp) })).sort((a, b) => b.xp - a.xp)
  return { list, total: list.reduce((n, g) => n + g.xp, 0), lamp: !!info?.lamps?.length }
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
  ].filter(Boolean)
}
const levelTitle = (n) => (n.have != null && n.have >= n.level ? `You are level ${n.have}` : n.have != null ? `You are level ${n.have}. Click to tick it off by hand` : n.met ? 'Ticked off. Click to undo' : 'Click to tick off')
</script>
