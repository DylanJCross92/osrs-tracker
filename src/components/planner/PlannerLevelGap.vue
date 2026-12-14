<template>
  <div class="pn-gap">
    <button type="button" class="btn-text pn-gap-btn" :aria-expanded="open" @click="open = !open">
      {{ open ? 'Hide' : 'Show' }} {{ usual.length.toLocaleString('en-US') }} {{ usual.length < rows.length ? 'key ' : '' }}level{{ usual.length === 1 ? '' : 's' }} {{ where }}
    </button>
    <template v-if="open">
      <ul class="pn-lvls">
        <li v-for="r in shown" :key="r.key">
          <span class="pn-lvl-date"><b>{{ dateText(r.etaDays) }}</b> <small>{{ weekday(r.etaDays) }}</small></span>
          <img :src="skillIconSrc(r.skill)" alt="" width="18" height="18" />
          <span class="pn-lvl-text"><b>Level {{ r.level }} {{ r.skill }}</b> <small v-if="note(r)">{{ note(r) }}</small></span>
        </li>
      </ul>
      <p class="pn-gap-more">
        <button v-if="list.length > shown.length" type="button" class="btn-text" @click="limit += STEP">Show {{ Math.min(STEP, list.length - shown.length) }} more</button>
        <button v-if="usual.length < rows.length" type="button" class="btn-text" @click="every = !every">{{ every ? 'Key levels only' : `Show every level (${rows.length.toLocaleString('en-US')})` }}</button>
      </p>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { skillIconSrc } from '@/utils/osrsSkills'

// The dates of the levels between two stops of the What's next timeline (rows from planLevels()), closed until asked for.
// A short stretch lists every level; a long one starts with the ones that matter and can show them all.
const props = defineProps({
  rows: { type: Array, required: true },
  where: { type: String, default: 'in between' },
})
const ALL_UP_TO = 12
const STEP = 40
const open = ref(false)
const every = ref(false)
const limit = ref(STEP)
const usual = computed(() => {
  if (props.rows.length <= ALL_UP_TO) return props.rows
  const key = props.rows.filter((r) => r.significant)
  return key.length ? key : props.rows
})
const list = computed(() => (every.value ? props.rows : usual.value))
const shown = computed(() => list.value.slice(0, limit.value))

const thisYear = new Date().getFullYear()
const at = (days) => new Date(Date.now() + days * 86_400_000)
const dateText = (days) => at(days).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(at(days).getFullYear() === thisYear ? {} : { year: 'numeric' }) })
const weekday = (days) => at(days).toLocaleDateString(undefined, { weekday: 'short' })
const note = (r) => [r.goal ? 'Goal' : '', r.unlock ? `Unlock ${r.unlock}` : '', r.level === 92 ? 'Half the XP to 99' : ''].filter(Boolean).join(' · ')
</script>
