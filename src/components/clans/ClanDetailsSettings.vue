<template>
  <!-- Owner only: the clan's name, description, in-game clan chat and homeworld -->
  <section class="cl-sec cdt" aria-labelledby="cdt-h">
    <header class="cl-sec-head">
      <h2 id="cdt-h" class="sec-title">Clan details</h2>
      <p class="cl-sec-blurb">The name and description people see, and where the clan meets in game.</p>
    </header>
    <div class="cl-panel cl-panel-pad">
      <form class="cdt-form" novalidate @submit.prevent="save">
        <label class="clan-field">
          <span>Clan name <small>{{ name.length }}/40</small></span>
          <input v-model="name" type="text" maxlength="40" autocomplete="off" data-1p-ignore :disabled="busy" />
        </label>
        <div class="cdt-pair">
          <label class="clan-field">
            <span>Clan chat <small>{{ chat.length }}/12</small></span>
            <input v-model="chat" type="text" maxlength="12" autocomplete="off" placeholder="e.g. VWarriors" data-1p-ignore :disabled="busy" />
          </label>
          <label class="clan-field">
            <span>Homeworld</span>
            <input v-model="world" type="text" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="e.g. 508" data-1p-ignore :disabled="busy" @input="world = world.replace(/\D/g, '')" />
          </label>
        </div>
        <label class="clan-field">
          <span>Description <small>{{ description.length }}/200</small></span>
          <textarea v-model="description" maxlength="200" rows="3" :disabled="busy"></textarea>
        </label>
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
        <div class="clan-btns">
          <button class="btn btn-primary" type="submit" :disabled="busy || !changed || name.trim().length < 3">{{ busy ? 'Saving…' : saved ? 'Saved' : 'Save details' }}</button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'

const props = defineProps({ clan: { type: Object, required: true } })
const emit = defineEmits(['saved'])

const name = ref(props.clan.name)
const description = ref(props.clan.description || '')
const chat = ref(props.clan.clanChat || '')
const world = ref(props.clan.homeworld ? String(props.clan.homeworld) : '')
const busy = ref(false)
const saved = ref(false)
const error = ref('')

const changed = computed(
  () => name.value.trim() !== props.clan.name || description.value.trim() !== (props.clan.description || '') || chat.value.trim() !== (props.clan.clanChat || '') || world.value !== (props.clan.homeworld ? String(props.clan.homeworld) : ''),
)

async function save() {
  if (busy.value || !changed.value) return
  busy.value = true
  error.value = ''
  saved.value = false
  try {
    const res = await clansApi.updateDetails(props.clan.slug, { name: name.value.trim(), description: description.value.trim(), clanChat: chat.value.trim(), homeworld: world.value })
    emit('saved', res.clan)
    saved.value = true
    setTimeout(() => (saved.value = false), 2000)
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
</script>
