<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card cz-modal" role="dialog" aria-modal="true" aria-label="Customize your profile">
      <div class="share-modal-header">
        <h2>Customize your profile</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <div class="cz-body">
        <section class="cz-block">
          <h3 class="sec-title">Picture and bio</h3>
          <div class="cz-profile">
            <div class="cz-pic" :class="{ 'is-busy': busyPic }">
              <span class="cz-pic-frame">
                <PlayerAvatar :name="username" :key="pictureKey" />
                <span class="cz-pic-overlay">
                  <label class="cz-pic-btn">
                    {{ busyPic ? 'Uploading…' : 'Upload' }}
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" :disabled="busyPic" aria-label="Upload a picture" @change="pickPicture" />
                  </label>
                  <button v-if="current.hasAvatar" class="cz-pic-btn is-remove" type="button" :disabled="busyPic" @click="removePicture">Remove</button>
                </span>
              </span>
            </div>
            <div class="cz-bio">
              <textarea v-model="form.bio" maxlength="300" aria-label="Bio" placeholder="Write a bio: a line or two about you and your account"></textarea>
              <small class="cz-bio-count" aria-hidden="true">{{ form.bio.length }}/300</small>
            </div>
          </div>
          <small class="cz-pic-hint">Hover your picture to change or remove it. Squares work best; it is shrunk to 256 pixels before upload.</small>
          <p v-if="picError" class="auth-error" role="alert">{{ picError }}</p>
        </section>

        <section class="cz-block">
          <h3 class="sec-title">Theme</h3>
          <p v-if="themesFailed" class="auth-error" role="alert">Could not load your themes. Close this and try again.</p>
          <p v-else-if="!choices" class="cz-theme-name">Checking what you have unlocked…</p>
          <template v-else>
            <!-- What they can wear now; the full list, with what is still locked, is the Theme panel -->
            <div class="cz-themes" role="group" aria-label="Profile theme">
              <button v-for="o in themeOptions" :key="o.key" type="button" class="cz-theme" :class="{ on: form.theme === o.key }" :aria-pressed="form.theme === o.key" :aria-label="o.name" :title="o.name" @click="pickTheme(o.key)">
                <img v-if="o.icon" :class="{ 'is-mastery': o.mastery }" :src="o.icon" alt="" loading="lazy" referrerpolicy="no-referrer" />
                <span v-else class="cz-theme-dot" :style="o.swatch" aria-hidden="true" />
              </button>
            </div>
            <p class="cz-theme-name" aria-live="polite"><b>{{ chosen.name }}</b><template v-if="chosen.words">: {{ chosen.words }}</template></p>
          </template>
          <button class="btn-text cz-theme-all" type="button" :disabled="busy" @click="seeAllThemes">{{ changed ? 'Save and see all themes' : 'See all themes and how to unlock them' }}</button>
        </section>

        <section class="cz-block">
          <h3 class="sec-title">Pinned achievement</h3>
          <label class="cz-field">
            <span>Shown at the top of your profile</span>
            <select v-model="form.pinned" :disabled="!pinChoices.length">
              <option value="">{{ pinChoices.length ? 'None' : 'Nothing earned yet' }}</option>
              <optgroup v-for="g in pinChoices" :key="g.category" :label="g.category">
                <option v-for="a in g.items" :key="a.key" :value="a.key">{{ a.title }}</option>
              </optgroup>
            </select>
          </label>
        </section>

      </div>

      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
      <div class="cz-actions">
        <button class="btn btn-ghost" type="button" @click="$emit('close')">Cancel</button>
        <button class="btn btn-primary" type="button" :disabled="busy" @click="save">{{ busy ? 'Saving…' : 'Save changes' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { ApiError } from '@/api/client'
import { profilePageApi } from '@/api/profilePage'
import { THEMES, dressTheme, themeByKey, themeSwatch } from '@/data/profileThemes'
import { signatureOf } from '@/data/themeSignatures'
import { usePlayersStore } from '@/stores/players'
import { useAvatarsStore } from '@/stores/avatars'
import { refreshProfiles } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { squareJpeg } from '@/utils/imageResize'
import { pinOptions } from '@/utils/badges'
import { track } from '@/utils/analytics'

const props = defineProps({
  username: { type: String, required: true },
  page: { type: Object, required: true },
  // The profile's achievements, so the owner can pin one they have earned.
  achievements: { type: Array, default: () => [] },
})
// `preview` tries a theme on the page behind (null to stop); `themes` asks for the full Theme panel.
const emit = defineEmits(['close', 'saved', 'preview', 'themes'])
const { showToast } = useToast()
const store = usePlayersStore()
const avatarsStore = useAvatarsStore()

const current = reactive({ ...props.page })
const pinChoices = pinOptions(props.achievements)
const form = reactive({ bio: props.page.bio || '', pinned: props.page.pinnedAchievement || '', theme: props.page.theme || '' })
const busy = ref(false)
const busyPic = ref(false)
const error = ref('')
const picError = ref('')
const pictureKey = ref(0)

const message = (err) => (err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong, please try again.')

// The picture is saved as soon as it is picked; the text fields wait for "Save changes".
async function pickPicture(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  picError.value = ''
  busyPic.value = true
  try {
    const blob = await squareJpeg(file)
    Object.assign(current, await profilePageApi.uploadAvatar(props.username, blob))
    await Promise.all([store.loadPlayer(props.username).catch(() => {}), avatarsStore.refresh()])
    pictureKey.value++
    refreshProfiles()
    track('profile_picture', { action: 'upload' })
    emit('saved', { ...current })
  } catch (err) {
    picError.value = message(err)
  } finally {
    busyPic.value = false
  }
}
async function removePicture() {
  picError.value = ''
  busyPic.value = true
  try {
    Object.assign(current, await profilePageApi.removeAvatar(props.username))
    await Promise.all([store.loadPlayer(props.username).catch(() => {}), avatarsStore.refresh()])
    pictureKey.value++
    refreshProfiles()
    track('profile_picture', { action: 'remove' })
    emit('saved', { ...current })
  } catch (err) {
    picError.value = message(err)
  } finally {
    busyPic.value = false
  }
}

// --- Theme: the ones unlocked on their stats ---
const choices = ref(null)
const themesFailed = ref(false)
const option = (t) => {
  if (!t) return { key: '', name: 'Classic gold', words: '', swatch: themeSwatch(null), icon: '', mastery: false }
  // The cape is the one this player would wear (see dressTheme).
  const cape = dressTheme(t, choices.value.facts.skills).cape
  return { key: t.key, name: t.name, words: signatureOf(t), swatch: themeSwatch(t), icon: cape?.icon || '', mastery: cape?.tier === 'mastery' }
}
const themeOptions = computed(() => {
  const unlocked = new Set(choices.value.unlocked)
  // The one being worn is always there to go back to.
  return [option(null), ...THEMES.filter((t) => unlocked.has(t.key) || t.key === props.page.theme).map(option)]
})
const chosen = computed(() => option(themeByKey(form.theme)))
function pickTheme(key) {
  form.theme = key
  emit('preview', key)
}

const themeChanged = () => form.theme !== (current.theme || '')
const changed = computed(() => form.bio !== (current.bio || '') || form.pinned !== (current.pinnedAchievement || '') || themeChanged())

async function persist() {
  busy.value = true
  error.value = ''
  try {
    const wearing = themeChanged()
    const saved = await profilePageApi.save(props.username, { bio: form.bio, pinnedAchievement: form.pinned, ...(wearing && { theme: form.theme }) })
    track('profile_customize')
    if (wearing) {
      track('profile_theme', { theme: form.theme || 'classic', from: 'customize' })
      // Their picture wears it elsewhere on the site too.
      avatarsStore.refresh()
    }
    showToast('Profile saved.')
    emit('saved', saved)
    return true
  } catch (err) {
    error.value = message(err)
    return false
  } finally {
    busy.value = false
  }
}
async function save() {
  if (await persist()) emit('close')
}
// Anything changed here is saved on the way, so leaving for the panel loses nothing.
async function seeAllThemes() {
  if (changed.value && !(await persist())) return
  emit('themes')
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  try {
    choices.value = await profilePageApi.themes(props.username)
  } catch {
    themesFailed.value = true
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  emit('preview', null)
})
</script>
