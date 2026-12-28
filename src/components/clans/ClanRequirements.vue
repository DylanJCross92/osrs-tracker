<template>
  <!-- Owner only: what the clan asks of people who want to join -->
  <section class="cl-sec crq" aria-labelledby="crq-h">
    <header class="cl-sec-head">
      <h2 id="crq-h" class="sec-title">Join requirements</h2>
      <p class="cl-sec-blurb">Ask for a level or some kills. Anyone asking to join sees how they measure up, and you see it on each request.</p>
    </header>
    <div class="cl-panel cl-panel-pad">
      <form class="crq-form" novalidate @submit.prevent="save">
        <div v-if="rows.length" class="crq-table">
          <div class="crq-cols" aria-hidden="true"><span>Ask for</span><span>Which one</span><span>Min to max</span><span /></div>
          <ul class="crq-rows">
            <li v-for="(r, i) in rows" :key="r.key" class="crq-row">
              <div class="crq-kind"><SiteSelect :model-value="r.kind" :options="KINDS" :aria-label="`Requirement ${i + 1}: what to ask for`" align="left" @update:model-value="(v) => setKind(r, v)" /></div>
              <div class="crq-name">
                <SiteSelect v-if="r.kind === 'skill_level'" v-model="r.name" :options="SKILL_OPTIONS" placeholder="Choose a skill" :aria-label="`Requirement ${i + 1}: skill`" align="left" />
                <SiteSelect v-else-if="r.kind === 'account_type'" v-model="r.name" :options="ACCOUNT_OPTIONS" :aria-label="`Requirement ${i + 1}: type of account`" align="left" />
                <ClanActivityPicker v-else-if="r.kind === 'activity'" v-model="r.name" hide-note />
                <span v-else class="crq-hint">{{ r.kind === 'combat_level' ? 'Their combat level' : 'Across every skill' }}</span>
              </div>
              <div class="crq-amount">
                <div v-if="r.kind === 'activity'" class="crq-range">
                  <label class="crq-target">
                    <span class="sr-only">Fewest kills for requirement {{ i + 1 }}, {{ fmt(rangeOf(r.kind)[0]) }} to {{ fmt(rangeOf(r.kind)[1]) }}</span>
                    <input v-model="r.target" type="text" inputmode="numeric" :maxlength="digitsOf(r.kind)" placeholder="Kills" autocomplete="off" data-1p-ignore :disabled="busy" @input="onNumber(r, 'target')" @blur="onBlur(r, 'target')" />
                  </label>
                </div>
                <div v-else-if="HAS_MAX.includes(r.kind)" class="crq-range" role="group" :aria-label="`Requirement ${i + 1}: lowest and highest, ${fmt(rangeOf(r.kind)[0])} to ${fmt(rangeOf(r.kind)[1])}`">
                  <label class="crq-target">
                    <span class="sr-only">Lowest level for requirement {{ i + 1 }}</span>
                    <input v-model="r.target" type="text" inputmode="numeric" :maxlength="digitsOf(r.kind)" placeholder="Min" autocomplete="off" data-1p-ignore :disabled="busy" @input="onNumber(r, 'target')" @blur="onBlur(r, 'target')" />
                  </label>
                  <span class="crq-to" aria-hidden="true">to</span>
                  <label class="crq-max">
                    <span class="sr-only">Highest level for requirement {{ i + 1 }}</span>
                    <input v-model="r.max" type="text" inputmode="numeric" :maxlength="digitsOf(r.kind)" placeholder="Max" autocomplete="off" data-1p-ignore :disabled="busy" @input="onNumber(r, 'max')" @blur="onBlur(r, 'max')" />
                  </label>
                </div>
              </div>
              <button class="crq-remove" type="button" :disabled="busy" :aria-label="`Remove requirement ${i + 1}`" title="Remove" @click="remove(i)">✕</button>
            </li>
          </ul>
        </div>
        <p v-else class="crq-empty">Nothing is required yet, so anyone can ask to join.</p>

        <div v-if="rows.length < MAX" class="crq-adds">
          <button class="crq-add" type="button" :disabled="busy" @click="add"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10.5" /><path d="M12 7.5v9M7.5 12h9" /></svg>Add a requirement</button>
          <div class="crq-quick" role="group" aria-label="Quick add">
            <span>or start from</span>
            <button v-for="q in QUICK_ADDS" :key="q.label" type="button" class="crq-chipbtn" :disabled="busy || quickTaken(q)" @click="quickAdd(q)">{{ q.label }}</button>
          </div>
        </div>

        <div v-if="rows.length" class="clan-switch-block crq-strict">
          <div class="clan-switch-row">
            <button type="button" class="clan-switch" :class="{ on: enforce }" role="switch" :aria-checked="enforce" aria-label="Only let people who meet these ask to join" :disabled="busy" @click="enforce = !enforce"><i /></button>
            <b class="clan-switch-label">Only let people who meet these ask to join</b>
          </div>
          <p class="clan-switch-help">{{ enforce ? 'Someone who falls short is told what they need and cannot send a request.' : 'Anyone can ask. You see who meets what and decide.' }}</p>
        </div>

        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
        <div v-if="changed || busy || saved" class="clan-btns">
          <button class="btn btn-primary" type="submit" :disabled="busy || !changed">{{ busy ? 'Saving…' : saved ? 'Saved' : 'Save requirements' }}</button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import ClanActivityPicker from '@/components/clans/ClanActivityPicker.vue'
import SiteSelect from '@/components/SiteSelect.vue'
import { ACCOUNT_OPTIONS, HAS_MAX, QUICK_ADDS, RANGES } from '@/utils/requirementRanges'
import { SKILLS } from '@/utils/bingoBoard'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/clan-requirements.css'

const props = defineProps({ clan: { type: Object, required: true } })
const emit = defineEmits(['saved'])

const MAX = 8
const KINDS = [
  { value: 'total_level', label: 'Total level' },
  { value: 'combat_level', label: 'Combat level' },
  { value: 'skill_level', label: 'A skill level' },
  { value: 'activity', label: 'Boss or clue kills' },
  { value: 'account_type', label: 'Type of account' },
]

const rangeOf = (kind) => RANGES[kind] || RANGES.total_level
const digitsOf = (kind) => String(rangeOf(kind)[1]).length
const fmt = (n) => Number(n).toLocaleString('en-US')
const SKILL_OPTIONS = SKILLS.map((name) => ({ value: name, label: name }))

let seq = 0
const fromSaved = (items) => (items || []).map((r) => ({ key: ++seq, kind: r.kind, name: r.name || '', target: r.target == null ? '' : String(r.target), max: r.max == null ? '' : String(r.max) }))
const rows = ref(fromSaved(props.clan.requirements?.items))
const enforce = ref(Boolean(props.clan.requirements?.enforce))
const busy = ref(false)
const saved = ref(false)
const error = ref('')

const numberOrNothing = (v) => (v === '' || v == null ? undefined : Number(v))
const body = () => ({ enforce: enforce.value, items: rows.value.map((r) => ({ kind: r.kind, name: r.name, target: numberOrNothing(r.target), max: numberOrNothing(r.max) })) })
const snapshot = (items, strict) =>
  JSON.stringify({ strict: Boolean(strict && items.length), items: items.map((r) => [r.kind, r.name || '', r.target === '' || r.target == null ? null : Number(r.target), r.max === '' || r.max == null ? null : Number(r.max)]) })
const changed = computed(() => snapshot(rows.value, enforce.value) !== snapshot(props.clan.requirements?.items || [], props.clan.requirements?.enforce))

// Digits only, no leading zeros, and never above what the server allows for this kind. A number below the lowest is raised when the box is left.
function onNumber(r, field) {
  const digits = String(r[field]).replace(/\D/g, '').replace(/^0+/, '')
  const top = rangeOf(r.kind)[1]
  r[field] = digits && Number(digits) > top ? String(top) : digits
}
function onBlur(r, field) {
  const low = rangeOf(r.kind)[0]
  if (r[field] !== '' && Number(r[field]) < low) r[field] = String(low)
}
const setKind = (r, kind) => {
  if (r.kind === kind) return
  r.kind = kind
  r.name = kind === 'account_type' ? 'any_ironman' : ''
  if (kind === 'account_type') r.target = r.max = ''
  if (!HAS_MAX.includes(kind)) r.max = ''
  onNumber(r, 'target')
  onNumber(r, 'max')
}
const add = () => rows.value.push({ key: ++seq, kind: 'total_level', name: '', target: '', max: '' })
const sameThing = (a, b) => a.kind === b.kind && (a.kind === 'account_type' || (a.name || '') === (b.name || ''))
const quickTaken = (q) => rows.value.some((r) => sameThing(r, q.item))
const quickAdd = (q) => {
  if (rows.value.length < MAX && !quickTaken(q)) rows.value.push({ key: ++seq, name: '', ...q.item })
}
const remove = (i) => {
  rows.value.splice(i, 1)
  if (!rows.value.length) enforce.value = false
}

// What is wrong with the rows before they are sent, or ''.
function problem() {
  for (const r of rows.value) {
    if (r.kind === 'skill_level' && !r.name) return 'Choose a skill for each skill requirement.'
    if (r.kind === 'activity' && !r.name) return 'Choose a boss or clue tier for each kill requirement.'
    if (r.kind === 'activity' && r.target === '') return 'Enter how many kills for each boss requirement.'
    if (HAS_MAX.includes(r.kind) && r.target === '' && r.max === '') return 'Enter a lowest or a highest for each level requirement.'
    if (r.target !== '' && r.max !== '' && Number(r.target) > Number(r.max)) return 'The lowest cannot be above the highest.'
  }
  const seen = new Set()
  for (const r of rows.value) {
    const key = r.kind === 'account_type' ? r.kind : `${r.kind}|${r.name}`
    if (seen.has(key)) return 'The same thing is listed twice.'
    seen.add(key)
  }
  return ''
}

async function save() {
  if (busy.value || !changed.value) return
  error.value = problem()
  if (error.value) return
  busy.value = true
  error.value = ''
  saved.value = false
  try {
    const res = await clansApi.setRequirements(props.clan.slug, body())
    emit('saved', res.requirements)
    saved.value = true
    setTimeout(() => (saved.value = false), 2000)
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
</script>
