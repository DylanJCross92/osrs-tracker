<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card rec-share-modal" role="dialog" aria-modal="true" :aria-label="`Challenge a friend as ${displayName}`">
      <div class="share-modal-header">
        <h2>Challenge a friend</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <SharePreview :src="imageUrl" :alt="`${displayName} challenges you to beat their week`" :filename="`${username}-challenge.png`" loading-text="Drawing your challenge card…" @download="sent('download')" />

      <p class="rec-share-text">{{ text }}</p>

      <div class="share-actions">
        <CopyButton class="btn btn-primary share-wide" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
        <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
        <CopyButton class="btn btn-ghost" :action="copyMessage"><ShareIcon name="message" />Copy message</CopyButton>
        <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
      </div>
      <p class="empty-hint share-modal-hint">Paste the link into Discord, a clan chat or a text. It shows this card, and your friend sees the two of you side by side after typing their RSN. No sign-up. The numbers update as you play.</p>
      <p v-if="selectedProfile?.username" class="empty-hint share-modal-hint rec-share-invite">
        Want them to join and follow you back? <CopyButton class="btn-text" :action="copyInvite">Copy my invite link</CopyButton>
      </p>
    </div>
  </div>
</template>

<script setup>
import CopyButton from '@/components/CopyButton.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { useToast } from '@/composables/useToast'
import { challengeImageUrl, challengeText, challengeUrl } from '@/utils/challenge'
import { track } from '@/utils/analytics'
import { useAuth } from '@/composables/useAuth'
import { inviteUrl } from '@/utils/invite'

const props = defineProps({
  username: { type: String, required: true },
  // 'hardcore' to challenge as the name's Hardcore Worlds character.
  mode: { type: String, default: 'main' },
  displayName: { type: String, required: true },
  // XP gained in the last 7 days, for the message. 0 when unknown.
  weekXp: { type: Number, default: 0 },
  source: { type: String, default: 'profile' },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()
const { selectedProfile } = useAuth()

const imageUrl = computed(() => challengeImageUrl(props.username, props.mode))
const link = computed(() => challengeUrl(props.username, props.mode))
const text = computed(() => challengeText(props.displayName, props.weekXp))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS,OldSchoolRuneScape`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(text.value)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'

const sent = (method) => track('challenge_share', { method, source: props.source, item: props.username.toLowerCase() })

async function copy(value, done) {
  try {
    await navigator.clipboard.writeText(value)
    showToast(done)
    return true
  } catch {
    showToast('Could not copy, select the text and copy it by hand.')
    return false
  }
}
function copyLink() {
  sent('copy_link')
  return copy(link.value, 'Challenge link copied! Send it to a friend.')
}
function copyMessage() {
  sent('copy_message')
  return copy(`${text.value} ${link.value}`, 'Message copied!')
}

// Your own invite link (it is made from the profile you own), next to the challenge for this card.
function copyInvite() {
  track('invite_share', { method: 'copy_link', source: 'challenge_modal', item: selectedProfile.value.username })
  return copy(inviteUrl(selectedProfile.value.username, selectedProfile.value.mode), 'Invite link copied! Send it to a friend.')
}

async function copyImage() {
  sent('copy_image')
  try {
    const blob = await fetch(imageUrl.value).then((r) => r.blob())
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
    showToast('Image copied! Paste it anywhere.')
    return true
  } catch {
    showToast('Could not copy the image.')
    return false
  }
}

async function nativeShare() {
  sent('native')
  try {
    await navigator.share({ title: `${props.displayName} challenges you`, text: text.value, url: link.value })
  } catch {
    // Dismissed by the user, nothing to do.
  }
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  document.addEventListener('keydown', onKey)
  track('challenge_open', { source: props.source })
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
