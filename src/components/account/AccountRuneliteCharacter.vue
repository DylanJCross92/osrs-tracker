<template>
  <div class="arc">
    <div class="arc-top">
      <div class="arc-id">
        <div class="arc-name">
          <b>{{ character.name }}</b>
          <span v-if="type" class="arc-type">{{ type }}</span>
        </div>
      </div>
      <div class="arc-actions">
        <button class="btn btn-primary" type="button" @click="$emit('open', 'quests')">Open quest tracker</button>
        <button class="btn btn-ghost" type="button" @click="$emit('open', 'planner')">Open planner</button>
      </div>
    </div>

    <dl class="arc-when">
      <div v-for="t in times" :key="t.label">
        <dt>{{ t.label }}</dt>
        <dd>{{ t.ago }}</dd>
        <dd class="arc-exact">{{ t.exact }}</dd>
      </div>
    </dl>

    <h3 class="arc-h">What’s synced</h3>
    <div class="arc-capes">
      <div v-for="c in capes" :key="c.key" class="arc-cape" :class="{ earned: c.left === 0 }">
        <img :src="c.art" alt="" />
        <div class="arc-cape-text">
          <h4>{{ c.title }}</h4>
          <p class="arc-count"><b>{{ c.done }}</b><span> / {{ c.total }} {{ c.unit }}</span></p>
          <i class="arc-bar" aria-hidden="true"><i :style="{ width: c.width }" /></i>
          <small>{{ c.note }}</small>
          <small class="arc-updated">{{ c.updated }}</small>
        </div>
      </div>
    </div>
    <ul class="arc-also">
      <li v-for="a in also" :key="a.label"><span>{{ a.label }}</span><b>{{ a.value }}</b><small>{{ a.updated }}</small></li>
    </ul>

    <section class="arc-part">
      <div class="arc-part-head">
        <h3>Sync history</h3>
      </div>
      <ol class="arc-log">
        <li v-for="(e, i) in log" :key="`${e.at}-${i}`" :class="{ quiet: e.quiet }">
          <time :datetime="e.at"><b>{{ e.ago }}</b><span>{{ e.exact }}</span></time>
          <div>
            <p v-for="(line, j) in e.lines" :key="j"><span class="arc-kind" :class="`k-${line.kind}`">{{ line.label }}</span>{{ line.text }}</p>
          </div>
        </li>
      </ol>
      <button v-if="history.length > SHORT_LOG" class="arc-more" type="button" @click="allLog = !allLog">{{ allLog ? 'Show fewer' : `Show all ${history.length}` }}</button>
    </section>

    <section class="arc-part">
      <div class="arc-part-head">
        <h3>Quests</h3>
        <div class="arc-switch" role="group" aria-label="Which quests to show">
          <button v-for="t in questTabs" :key="t.key" type="button" :class="{ on: shown === t.key }" :aria-pressed="shown === t.key" @click="pick(t.key)">{{ t.label }} <span>{{ t.names.length }}</span></button>
        </div>
      </div>
      <p v-if="!list.length" class="arc-empty">{{ EMPTY[shown] }}</p>
      <template v-else>
        <ul class="arc-quests" :class="`is-${shown}`">
          <li v-for="q in visible" :key="q">{{ q }}</li>
        </ul>
        <button v-if="list.length > SHORT" class="arc-more" type="button" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${list.length}` }}</button>
      </template>
    </section>

    <section class="arc-part">
      <div class="arc-part-head">
        <h3>Achievement diaries</h3>
        <p class="arc-legend">Easy · Medium · Hard · Elite</p>
      </div>
      <ul class="arc-diaries">
        <li v-for="r in regions" :key="r.slug" :class="{ full: r.done === 4 }">
          <span class="arc-region">{{ r.name }}</span>
          <span class="arc-pips" role="img" :aria-label="r.label">
            <i v-for="(t, i) in DIARY_TIERS" :key="t.key" :class="[`t-${t.key}`, { on: r.tiers[i] }]">{{ t.label[0] }}</i>
          </span>
        </li>
      </ul>
    </section>

    <div class="arc-foot">
      <button class="arc-remove" type="button" :disabled="busy" @click="$emit('remove')">Remove {{ character.name }}</button>
    </div>
  </div>
</template>

<script setup>
import '@/assets/css/account-runelite-character.css'
import { computed, ref } from 'vue'
import { DIARY_REGIONS, DIARY_TIERS, DIARY_TOTAL } from '@/data/diaryIds'
import { gameImage } from '@/utils/gameImage'
import { historyLines, syncedAgo, syncedExact } from '@/utils/runeliteSync'

// One character the RuneLite plugin has synced: when it last synced, what has been synced, what each sync brought, and the quests and diaries themselves.
const props = defineProps({
  character: { type: Object, required: true },
  busy: { type: Boolean, default: false },
})
defineEmits(['open', 'remove'])

const TYPES = { ironman: 'Ironman', ultimate: 'Ultimate ironman', hardcore: 'Hardcore ironman', group: 'Group ironman', hardcore_group: 'Hardcore group ironman', unranked_group: 'Unranked group ironman' }
const EMPTY = { finished: 'No quests finished yet.', in_progress: 'Nothing on the go right now.', not_started: 'Every quest is started or finished.' }
const SHORT = 12

const type = computed(() => TYPES[props.character.accountType] || '')

const SHORT_LOG = 6
const allLog = ref(false)
const history = computed(() => props.character.history || [])
const log = computed(() => history.value.slice(0, allLog.value ? undefined : SHORT_LOG).map((e) => ({ at: e.at, quiet: !!e.same, ago: syncedAgo(e.at), exact: syncedExact(e.at), lines: historyLines(e) })))
const moment = (label, iso) => ({ label, ago: iso ? syncedAgo(iso) : '', exact: iso ? syncedExact(iso) : '' })
const times = computed(() => {
  const c = props.character
  return [moment('Last synced', c.syncedAt), moment('Last new progress', c.changedAt), moment('Syncing since', c.firstSyncedAt)]
})
const updated = (key) => {
  const iso = props.character.updated?.[key]
  return iso ? `Updated ${syncedAgo(iso).toLowerCase()}` : ''
}
const also = computed(() => {
  const c = props.character
  const rows = []
  if (c.questPoints !== null && c.questPoints !== undefined) rows.push({ label: 'Quest points', value: String(c.questPoints), updated: updated('questPoints') })
  rows.push({ label: 'Account type', value: type.value || 'Regular', updated: '' })
  return rows
})

const names = computed(() => {
  const by = { finished: [], in_progress: [], not_started: [] }
  // The parts of Recipe for Disaster are one quest here, as in the tracker.
  for (const [name, state] of Object.entries(props.character.quests || {})) if (!name.startsWith('Recipe for Disaster - ')) by[state]?.push(name)
  for (const list of Object.values(by)) list.sort((a, b) => a.localeCompare(b))
  return by
})
const questTabs = computed(() => [
  { key: 'finished', label: 'Done', names: names.value.finished },
  { key: 'in_progress', label: 'In progress', names: names.value.in_progress },
  { key: 'not_started', label: 'Left', names: names.value.not_started },
])
const shown = ref('finished')
const all = ref(false)
function pick(key) {
  shown.value = key
  all.value = false
}
const list = computed(() => names.value[shown.value])
const visible = computed(() => (all.value ? list.value : list.value.slice(0, SHORT)))

const regions = computed(() =>
  DIARY_REGIONS.map((r) => {
    const tiers = props.character.diaries?.[r.slug] || [false, false, false, false]
    const done = DIARY_TIERS.filter((_, i) => tiers[i]).map((t) => t.label)
    return { ...r, tiers, done: done.length, label: done.length ? `${r.name}: ${done.join(', ')} done` : `${r.name}: none done` }
  }),
)

function cape(key, title, file, done, total, unit) {
  const left = Math.max(0, total - done)
  return { key, title, art: gameImage('render', `${file}_detail.png`), done, total, unit, left, width: `${total ? Math.min(100, (done / total) * 100) : 0}%`, note: left === 0 ? 'Earned' : `${left} to go`, updated: updated(key) }
}
const capes = computed(() => {
  const c = props.character
  return [
    cape('quests', 'Quest point cape', 'Quest_point_cape', c.questsDone, c.questsTotal || 0, 'quests'),
    cape('diaries', 'Achievement diary cape', 'Achievement_diary_cape', c.diariesDone, DIARY_TOTAL, 'tiers'),
  ]
})
</script>
