<template>
  <!-- A method of the player's own: the ones saved before for this skill (listed like the training methods), and a form for a new one -->
  <div class="cmf">
    <section v-if="saved.length" class="cmf-saved" aria-label="Your custom methods">
      <h4 class="cmf-h">Your custom methods</h4>
      <MethodPicker :model-value="selectedId" :methods="saved.map(asMethod)" inline :allow-custom="false" removable @update:model-value="useId" @remove="(m) => remove(m.savedId)" />
    </section>

    <section class="cmf-new">
      <h4 v-if="saved.length" class="cmf-h">New method</h4>
      <div class="cmf-row cmf-row-name">
        <label class="cmf-field">
          <span>Name</span>
          <input type="text" :value="modelValue.name" maxlength="30" autocomplete="off" placeholder="What you call it" @input="update({ name: $event.target.value })" />
        </label>
        <div class="cmf-field">
          <span>Effort</span>
          <SiteSelect :model-value="modelValue.intensity || ''" :options="effortOptions" aria-label="Effort" align="left" @update:model-value="(v) => update({ intensity: v })" />
        </div>
      </div>
      <div class="cmf-row">
        <label class="cmf-field">
          <span>XP per hour</span>
          <NumberInput :model-value="modelValue.xpPerHour" :min="1" :max="10000000" commit="blur" @update:model-value="update({ xpPerHour: $event })" />
        </label>
        <label class="cmf-field">
          <span>GP per hour</span>
          <input type="text" inputmode="numeric" :value="gpText" autocomplete="off" placeholder="Optional" @input="onGp" @blur="gpText = fmt(modelValue.gpPerHour)" />
        </label>
        <label class="cmf-field">
          <span>Level needed</span>
          <NumberInput :model-value="modelValue.minLevel" :min="1" :max="99" commit="blur" allow-empty placeholder="Optional" @update:model-value="update({ minLevel: $event })" />
        </label>
      </div>
      <label class="cmf-field cmf-note">
        <span>Note</span>
        <input type="text" :value="modelValue.note || ''" maxlength="60" autocomplete="off" placeholder="Where it is, or what it needs (optional)" @input="update({ note: $event.target.value })" />
      </label>
      <div v-if="skill" class="cmf-foot">
        <small>{{ usable && !named ? 'Give it a name to keep it in your list.' : 'GP is optional. A minus means the method costs gp.' }}</small>
        <button type="button" class="btn btn-ghost cmf-save-btn" :disabled="!canSave" @click="saveIt">{{ alreadySaved ? 'Saved to my list' : 'Save to my list' }}</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import NumberInput from '@/components/NumberInput.vue'
import SiteSelect from '@/components/SiteSelect.vue'
import MethodPicker from '@/components/planner/MethodPicker.vue'
import { useCustomMethods } from '@/composables/useCustomMethods'
import { asMethod } from '@/utils/customMethods'
import { CUSTOM_INTENSITIES, cleanCustomMethod } from '@/utils/planner'

// v-model: { name, xpPerHour, gpPerHour, intensity, minLevel, note } (gpPerHour null when it is not known; the last three are optional).
// With a skill, the methods the player has saved for it are listed (and this one can be added to them).
const props = defineProps({ modelValue: { type: Object, required: true }, skill: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])

const effortOptions = [{ value: '', label: 'Not sure' }, ...CUSTOM_INTENSITIES.map((e) => ({ value: e, label: e }))]
const customs = useCustomMethods()
const saved = computed(() => (props.skill ? customs.methodsFor(props.skill) : []))
const clean = computed(() => cleanCustomMethod(props.modelValue))
const usable = computed(() => !!clean.value)
const named = computed(() => !!clean.value?.name)
const alreadySaved = computed(() => !!props.skill && customs.isSaved(props.skill, props.modelValue))
const canSave = computed(() => usable.value && named.value && !alreadySaved.value)
const same = (m, c) => !!c && c.name.toLowerCase() === m.name.toLowerCase() && c.xpPerHour === m.xpPerHour && c.gpPerHour === m.gpPerHour && (c.intensity || '') === (m.intensity || '') && (c.minLevel || 0) === (m.minLevel || 0) && (c.note || '') === (m.note || '')
const selectedId = computed(() => {
  const m = saved.value.find((x) => same(x, clean.value))
  return m ? asMethod(m).id : ''
})
function useId(id) {
  const m = saved.value.find((x) => asMethod(x).id === id)
  if (m) emit('update:modelValue', { name: m.name, xpPerHour: m.xpPerHour, gpPerHour: m.gpPerHour, intensity: m.intensity || '', minLevel: m.minLevel || null, note: m.note || '' })
}
const saveIt = () => canSave.value && customs.save(props.skill, props.modelValue)
const remove = (id) => customs.remove(id)

const fmt = (n) => (n == null || Number.isNaN(n) ? '' : Math.round(n).toLocaleString('en-US'))
const gpText = ref(fmt(props.modelValue.gpPerHour))
// Changed from outside (another step opened, or a saved method picked): show its figure. What is being typed here is left alone.
watch(
  () => props.modelValue.gpPerHour,
  (v) => {
    const typed = parseGp(gpText.value)
    if (typed !== v) gpText.value = fmt(v)
  },
)

function parseGp(text) {
  const t = String(text).replace(/[,\s]/g, '')
  if (!/^-?\d+$/.test(t)) return null
  const n = parseInt(t, 10)
  return Math.abs(n) <= 1_000_000_000 ? n : null
}
const update = (patch) => emit('update:modelValue', { ...props.modelValue, ...patch })
function onGp(e) {
  gpText.value = e.target.value.replace(/[^\d,-]/g, '')
  update({ gpPerHour: parseGp(gpText.value) })
}
</script>
