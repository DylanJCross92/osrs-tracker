<template>
  <Teleport to="body">
    <div class="modal-overlay" @click.self="close">
      <form class="modal-card save-plan clan-create" role="dialog" aria-modal="true" aria-labelledby="cc-h" novalidate @submit.prevent="submit">
        <div class="share-modal-header">
          <h2 id="cc-h">{{ importing ? 'Import a clan' : 'Start a clan' }}</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="close">✕</button>
        </div>
        <div class="cimp-modes" role="tablist" aria-label="How to start">
          <button type="button" role="tab" :aria-selected="!importing" :class="{ active: !importing }" :disabled="busy" @click="setMode(false)">Start fresh</button>
          <button type="button" role="tab" :aria-selected="importing" :class="{ active: importing }" :disabled="busy" @click="setMode(true)">Import from Wise Old Man</button>
        </div>

        <template v-if="!importing">
          <p class="clan-desc cc-lead">A clan is your crew: a real clan, or a few friends. Invite people with a link, then run XP competitions between them.</p>
          <div class="clan-form cc-form">
            <label class="clan-field">
              <span>Clan name <small>{{ name.length }}/40</small></span>
              <input ref="nameInput" v-model="name" type="text" maxlength="40" autocomplete="off" placeholder="e.g. The Iron Clan" data-1p-ignore :disabled="busy" />
            </label>
            <div class="cc-pair">
              <label class="clan-field">
                <span>Clan chat <small>optional, {{ clanChat.length }}/12</small></span>
                <input v-model="clanChat" type="text" maxlength="12" autocomplete="off" placeholder="e.g. VWarriors" data-1p-ignore :disabled="busy" />
              </label>
              <label class="clan-field">
                <span>Homeworld <small>optional</small></span>
                <input v-model="homeworld" type="text" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="e.g. 508" data-1p-ignore :disabled="busy" @input="homeworld = homeworld.replace(/\D/g, '')" />
              </label>
            </div>
            <label class="clan-field">
              <span>Description <small>optional, {{ description.length }}/200</small></span>
              <textarea v-model="description" maxlength="200" rows="3" placeholder="A line about who this clan is for" :disabled="busy"></textarea>
            </label>
            <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
          </div>
          <p class="clan-note cc-note">Names and descriptions are plain text, and links are not allowed. You can own up to 3 clans.</p>
        </template>

        <template v-else>
          <p class="clan-desc cc-lead">Paste your Wise Old Man group link. Only a leader or moderator of the group can import it, using a player you have claimed here. You become the owner and its leaders become moderators.</p>
          <div class="clan-form cc-form">
            <label class="clan-field">
              <span>Wise Old Man group link or number</span>
              <input ref="groupInput" v-model="group" type="text" autocomplete="off" placeholder="wiseoldman.net/groups/1234" data-1p-ignore :disabled="busy" @input="preview = null" />
            </label>
            <div v-if="preview" class="cimp-preview" role="status">
              <b>{{ preview.name }}</b>
              <span v-if="preview.clanChat || preview.homeworld">{{ [preview.clanChat && `Clan chat ${preview.clanChat}`, preview.homeworld && `World ${preview.homeworld}`].filter(Boolean).join(' · ') }}</span>
              <span v-if="preview.links?.length || preview.foundedAt">{{ [preview.foundedAt && `Founded ${new Date(preview.foundedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`, preview.links?.length && `Links: ${preview.links.map((k) => k[0].toUpperCase() + k.slice(1)).join(', ')}`].filter(Boolean).join(' · ') }}</span>
              <span>{{ preview.memberCount }} {{ preview.memberCount === 1 ? 'member' : 'members' }}<template v-if="preview.moderators">, {{ preview.moderators }} will be {{ preview.moderators === 1 ? 'a moderator' : 'moderators' }}</template></span>
              <small v-if="preview.skipped">{{ preview.skipped }} {{ preview.skipped === 1 ? 'name' : 'names' }} cannot be used and will be left out.</small>
              <small v-if="preview.importAs" class="cimp-ok">You can import this as {{ preview.importAs }}.</small>
            </div>
            <p v-if="preview?.blocked" class="auth-error cimp-blocked" role="alert">{{ preview.blocked.message }}<template v-if="preview.blocked.reason === 'claim'">{{ ' ' }}<RouterLink to="/" @click="close">Claim your player</RouterLink></template></p>
            <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
          </div>
          <p class="clan-note cc-note">Members, ranks, join dates and links come over. Members are added a few a minute, and you can use the clan meanwhile. Past competitions stay on Wise Old Man.</p>
        </template>

        <div class="save-plan-actions">
          <button class="btn btn-ghost" type="button" :disabled="busy" @click="close">Cancel</button>
          <button v-if="!importing" class="btn btn-primary" type="submit" :disabled="busy || name.trim().length < 3">{{ busy ? 'Creating…' : 'Create clan' }}</button>
          <button v-else class="btn btn-primary" type="submit" :disabled="busy || !group.trim() || !!preview?.blocked">{{ busy ? (preview ? 'Importing…' : 'Checking…') : preview ? `Import ${preview.memberCount} members` : 'Check the group' }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { track } from '@/utils/analytics'

// Starting a clan, in a window on the Clans page. The new clan's own page opens when it is made.
const props = defineProps({ importFirst: { type: Boolean, default: false } })
const emit = defineEmits(['close'])
const router = useRouter()
const name = ref('')
const description = ref('')
const clanChat = ref('')
const homeworld = ref('')
const error = ref('')
const busy = ref(false)
const nameInput = ref(null)
const groupInput = ref(null)
// Importing a Wise Old Man group instead of starting fresh: the pasted link, and what it would bring once checked.
const importing = ref(props.importFirst)
const group = ref('')
const preview = ref(null)

function setMode(on) {
  if (busy.value || importing.value === on) return
  importing.value = on
  error.value = ''
  nextTick(() => (on ? groupInput : nameInput).value?.focus())
}

const close = () => !busy.value && emit('close')
const submit = () => (importing.value ? importGroup() : create())
// First press checks the group and shows what would come over; the second does the import.
async function importGroup() {
  if (busy.value || !group.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    if (!preview.value) {
      preview.value = await clansApi.importPreview(group.value.trim())
      return
    }
    const clan = await clansApi.importStart(group.value.trim())
    track('clan_import', { members: clan.memberCount })
    emit('close')
    router.push({ name: 'clan', params: { slug: clan.slug } })
  } catch (err) {
    preview.value = null
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
async function create() {
  if (busy.value || name.value.trim().length < 3) return
  busy.value = true
  error.value = ''
  try {
    const clan = await clansApi.create(name.value.trim(), description.value.trim(), clanChat.value.trim(), homeworld.value)
    track('clan_create')
    emit('close')
    router.push({ name: 'clan', params: { slug: clan.slug } })
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
const onKey = (e) => e.key === 'Escape' && close()
onMounted(() => {
  document.addEventListener('keydown', onKey)
  ;(props.importFirst ? groupInput : nameInput).value?.focus()
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
