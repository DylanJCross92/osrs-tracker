<template>
  <Teleport to="body">
    <div class="modal-overlay cjm-overlay" @click.self="$emit('close')">
      <div ref="card" class="modal-card cjm ccal-modal" role="dialog" aria-modal="true" aria-labelledby="ccal-modal-h" tabindex="-1">
        <div class="share-modal-header">
          <h2 id="ccal-modal-h">{{ form.id ? 'Change this event' : 'Add an event' }}</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <p class="ccal-intro">For masses, learner sessions, movie nights and the like. Competitions and bingos are added automatically.</p>
        <form class="ccal-form" novalidate @submit.prevent="$emit('save', form)">
          <div class="ccal-row">
            <label class="clan-field ccal-grow">
              <span>Name</span>
              <input ref="nameInput" v-model="form.title" type="text" maxlength="80" autocomplete="off" placeholder="Nex mass, movie night, learner session…" />
            </label>
            <div class="clan-field ccal-kind">
              <span>Kind</span>
              <!-- Opens toward the left: the box sits at the window's right edge, where a list opening rightwards would be cut off -->
              <SiteSelect v-model="form.kind" :options="KINDS" aria-label="Kind of event" align="right" />
            </div>
          </div>
          <div class="ccal-row">
            <label class="clan-field">
              <span>Starts</span>
              <input v-model="form.startsAt" type="datetime-local" />
            </label>
            <label class="clan-field">
              <span>Ends <small>optional</small></span>
              <input v-model="form.endsAt" type="datetime-local" />
            </label>
          </div>
          <div class="ccal-row">
            <div class="clan-field">
              <span>Repeats</span>
              <SiteSelect v-model="form.repeatEvery" :options="REPEAT_OPTIONS" aria-label="How often it repeats" align="left" />
            </div>
            <label v-if="form.repeatEvery" class="clan-field">
              <span>Until <small>optional</small></span>
              <input v-model="form.repeatUntil" type="date" />
            </label>
            <div class="clan-field">
              <span>Discord reminder</span>
              <SiteSelect v-model="form.remindMinutes" :options="REMIND_OPTIONS" aria-label="When to remind the clan" align="left" />
            </div>
          </div>
          <label class="clan-field">
            <span>Where <small>optional</small></span>
            <input v-model="form.location" type="text" maxlength="80" autocomplete="off" placeholder="World 330, clan chat, the Discord voice channel…" />
          </label>
          <label class="clan-field">
            <span>Details <small>optional</small></span>
            <textarea v-model="form.description" rows="3" maxlength="500" placeholder="What to bring, who is hosting, what to know."></textarea>
          </label>
          <p class="ccal-hint">You are entering times in your own time zone{{ zone ? ` (${zone})` : '' }}. A repeating event stays at the same time of day through daylight saving. Reminders go to the clan's Discord channel once the owner has connected one in Settings.</p>
          <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
          <div class="clan-btns">
            <button class="btn btn-primary" type="submit" :disabled="busy">{{ busy ? 'Saving…' : form.id ? 'Save changes' : 'Add to the calendar' }}</button>
            <button class="btn btn-ghost" type="button" :disabled="busy" @click="$emit('close')">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import { KINDS, REMIND_OPTIONS, REPEAT_OPTIONS, zoneName } from '@/utils/clanCalendar'
import '@/assets/css/clan-calendar.css'

// The window for adding or changing a calendar event. It works on its own copy of the values (`initial`), and hands the finished form back with
// `save`; the calendar behind it does the saving and closes this when that worked, so a refusal is shown here with what was typed still in place.
const props = defineProps({
  initial: { type: Object, required: true },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
})
const emit = defineEmits(['save', 'close'])

const form = reactive({ ...props.initial })
const zone = zoneName()
const card = ref(null)
const nameInput = ref(null)

const onKey = (e) => e.key === 'Escape' && !props.busy && emit('close')
onMounted(() => {
  window.addEventListener('keydown', onKey)
  nextTick(() => (nameInput.value || card.value)?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
