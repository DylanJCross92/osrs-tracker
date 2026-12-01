<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card rec-share-modal" role="dialog" aria-modal="true" :aria-label="`Share ${competition.title}`">
      <div class="share-modal-header">
        <h2>Share this {{ finished ? 'result' : 'race' }}</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <SharePreview :src="imageUrl" :alt="`${competition.title}: ${headline}`" :filename="`tickgains-competition-${competition.id}.png`" loading-text="Drawing the standings…" @download="sent('download')" />

      <p class="rec-share-text">{{ text }}</p>

      <div class="share-actions">
        <button class="btn btn-primary share-wide" type="button" @click="copyLink"><ShareIcon name="link" />Copy link</button>
        <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
        <button v-if="canCopyImage" class="btn btn-ghost" type="button" :disabled="copyingImage" @click="copyImage"><ShareIcon name="image" />{{ copyingImage ? 'Copying…' : 'Copy image' }}</button>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
      </div>
      <p class="empty-hint share-modal-hint">
        Pasted into Discord, X or Reddit, the link shows this card with the standings as they are when it is opened.
        {{ open ? (openJoin ? 'Anyone who opens it can join with their RuneScape name, no account needed.' : 'People who open it can see the standings and ask to join the clan.') : '' }}
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { competitionsApi } from '@/api/clans'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'

// The share window of a competition page: a picture of the title and the top five (drawn by the server from live numbers), a line of text that says
// who leads or won, and the usual ways to send it. `winners` are the rows ranked first with a gain; `rows` the whole board.
const props = defineProps({
  competition: { type: Object, required: true },
  winners: { type: Array, default: () => [] },
  openJoin: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const copyingImage = ref(false)
const version = Date.now()
const imageUrl = computed(() => `${competitionsApi.imageUrl(props.competition.id)}?v=${version}`)
const link = computed(() => competitionsApi.pageUrl(props.competition.id))
const finished = computed(() => props.competition.status === 'finished')
const open = computed(() => ['scheduled', 'running'].includes(props.competition.status))
const names = computed(() => props.winners.map((w) => w.displayName).join(' and '))
const gain = computed(() => (props.winners[0] ? `+${formatXp(props.winners[0].gain)} XP` : ''))
const headline = computed(() => {
  if (finished.value) return props.winners.length ? `${names.value} won with ${gain.value}` : 'No winner'
  return props.winners.length ? `${names.value} ${props.winners.length > 1 ? 'lead' : 'leads'} with ${gain.value}` : 'The race is on'
})
const text = computed(() => {
  const c = props.competition
  if (finished.value) return props.winners.length ? `${names.value} won ${c.title} on TickGains with ${gain.value}. See the final standings.` : `${c.title} on TickGains. See the final standings.`
  return props.winners.length ? `${names.value} ${props.winners.length > 1 ? 'lead' : 'leads'} ${c.title} on TickGains with ${gain.value}. Think you can catch up?` : `${c.title} is on at TickGains. Join in!`
})
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS,OldSchoolRuneScape`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(text.value)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'

const sent = (method) => track('competition_share', { method, item: props.competition.title })

async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(link.value)
    showToast('Link copied!')
  } catch {
    showToast('Could not copy the link.')
  }
}

async function copyImage() {
  sent('copy_image')
  copyingImage.value = true
  try {
    const blob = await fetch(imageUrl.value).then((r) => r.blob())
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
    showToast('Image copied! Paste it anywhere.')
  } catch {
    showToast('Could not copy the image. Use the download button on the card instead.')
  } finally {
    copyingImage.value = false
  }
}

async function nativeShare() {
  sent('native')
  try {
    await navigator.share({ title: props.competition.title, text: text.value, url: link.value })
  } catch {
    // Dismissed by the user, nothing to do.
  }
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
