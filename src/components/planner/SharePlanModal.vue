<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card plan-share" role="dialog" aria-modal="true" :aria-label="`Share ${plan.name}`">
      <div class="share-modal-header">
        <h2>Share this plan</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <!-- A link that carries the whole plan: no account, nothing stored, and it never says whose it is unless you choose to -->
      <p class="ps-lead">
        <template v-if="current">Public: anyone with the link can view <b>{{ plan.name }}</b>.</template>
        <template v-else>Anyone with this link can see <b>{{ plan.name }}</b>. No account needed, and nothing about your account is in it.</template>
      </p>
      <div class="ps-link">
        <input type="text" readonly :value="shareUrl" aria-label="Plan link" @focus="$event.target.select()" />
        <CopyButton class="btn btn-primary" :action="copyLink">Copy link</CopyButton>
      </div>
      <div class="share-actions ps-socials">
        <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="track('plan_share', { method: 'x', item: plan.name })"><ShareIcon name="x" />Post on X</a>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="track('plan_share', { method: 'reddit', item: plan.name })"><ShareIcon name="reddit" />Reddit</a>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More</button>
      </div>
      <label v-if="canName && !current" class="ps-toggle">
        <input v-model="withName" type="checkbox" />
        <span>Include my player name<small>Opens with {{ plan.player.rsn }}'s stats and live progress, and puts your name and profile picture on the image. Leave off to share just the plan.</small></span>
      </label>

      <!-- A picture of the plan to save or attach to a post (links cannot carry one). Drawn here in the browser, so nothing is uploaded. -->
      <div class="ps-image route-share">
        <button type="button" class="share-preview" :disabled="!blob" :title="blob ? 'Download image' : ''" :aria-label="blob ? 'Download plan image' : 'Drawing the picture'" @click="downloadImage">
          <span class="share-modal-preview">
            <span v-if="!blob && !imageFailed" class="empty-hint">Drawing the picture…</span>
            <span v-else-if="imageFailed" class="empty-hint">Could not draw the picture.</span>
            <img v-if="previewUrl" :src="previewUrl" :alt="`Overview of ${plan.name}`" />
          </span>
          <span v-if="blob" class="share-dl" aria-hidden="true"><ShareIcon name="download" :size="22" /><b>Download image</b></span>
        </button>
        <div class="share-actions is-pair">
          <CopyButton class="btn btn-primary" :disabled="!blob" :action="downloadImage" done-label="Saved!"><ShareIcon name="download" />Download image</CopyButton>
          <CopyButton v-if="canCopyImage" class="btn btn-ghost" :disabled="!blob" :action="copyImage"><ShareIcon name="image" />Copy image</CopyButton>
        </div>
        <p class="empty-hint share-modal-hint">Posts cannot carry the picture for you: download or copy it, then attach it.</p>
      </div>

      <!-- Optional: a short link with a preview picture, view counts and live progress. This one lives on your account. -->
      <details class="ps-more" :open="!!current || autoPublish">
        <summary>{{ current ? 'Short public link' : 'Want a short link with a preview image?' }}</summary>
        <template v-if="!loggedIn">
          <p class="ps-lead">A short public link needs a free account, so you can switch it off again whenever you like. You also get view counts.</p>
          <div class="share-actions">
            <RouterLink class="btn btn-primary" :to="{ name: 'login', query: { next: '/planner' } }">Log in</RouterLink>
            <RouterLink class="btn btn-ghost" :to="{ name: 'signup', query: { next: '/planner' } }">Create an account</RouterLink>
          </div>
        </template>
        <template v-else>
          <p v-if="!current && autoPublish && busy" class="ps-lead">Creating the public link…</p>
          <p v-else-if="current && autoPublish" class="ps-lead">It is not saved to your account.</p>

          <label v-if="canLive" class="ps-toggle">
            <input v-model="live" type="checkbox" :disabled="busy" @change="current && publish()" />
            <span>Show live progress<small>Also shows how far {{ plan.player.rsn }} has got, from their tracked XP.</small></span>
          </label>

          <p v-if="error" class="planner-error" role="alert">{{ error }}</p>

          <div v-if="!current" class="share-actions">
            <button class="btn btn-ghost share-wide" type="button" :disabled="busy" @click="publish">{{ busy ? 'Saving…' : 'Make a short public link' }}</button>
          </div>

          <template v-if="current">
            <details class="ps-preview">
              <summary>Preview</summary>
              <SharePreview :src="cardSrc" :alt="`Preview of ${plan.name}`" :filename="`${slugify(plan.name)}-plan.png`" loading-text="Drawing the preview…" @download="track('plan_share', { method: 'download', item: plan.name })" />
            </details>

            <div class="ps-stop">
              <template v-if="!confirmStop">
                <button class="btn-text" type="button" :disabled="busy" title="The public copy is a snapshot: press this after you change the plan" @click="publish">{{ busy ? 'Updating…' : 'Update public copy' }}</button>
                <button class="btn-text ps-off" type="button" @click="confirmStop = true">Stop sharing</button>
              </template>
              <template v-else>
                <span>The short link will stop working for everyone.</span>
                <button class="btn btn-ghost" type="button" :disabled="busy" @click="stopSharing">Yes, stop sharing</button>
                <button class="btn-text" type="button" @click="confirmStop = false">Keep it public</button>
              </template>
            </div>
          </template>
        </template>
      </details>
    </div>
  </div>
</template>

<script setup>
import CopyButton from '@/components/CopyButton.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { sharedPlansApi } from '@/api/sharedPlans'
import { useAuth } from '@/composables/useAuth'
import { useSharedPlans } from '@/composables/useSharedPlans'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { encodePlan, planQuery } from '@/utils/planner'
import { summarizePlan } from '@/utils/plannerTools'
import { drawPlanImage, planFileName, planOverview } from '@/utils/planImage'
import { saveRouteImage } from '@/utils/routeImage'
import { avatarFor } from '@/utils/avatar'
import { usePlayersStore } from '@/stores/players'
import { useAvatarsStore } from '@/stores/avatars'
import { profilePageApi } from '@/api/profilePage'

const props = defineProps({
  plan: { type: Object, required: true },
  // A plan for a profile that is not yours is never kept private: it is published the moment this window opens.
  autoPublish: { type: Boolean, default: false },
  // What the planner page has worked out for this plan from the player's tracked XP ({ plans }), when it is the plan on screen.
  live: { type: Object, default: null },
})
const emit = defineEmits(['close'])

const { loggedIn } = useAuth()
const { shareFor, share, stop } = useSharedPlans()
const { showToast } = useToast()

const current = computed(() => shareFor(props.plan.id))
const canLive = computed(() => !!props.plan.player?.rsn)
const live = ref(current.value?.mode === 'live' && canLive.value)
const mode = computed(() => (live.value && canLive.value ? 'live' : 'static'))
const busy = ref(false)
const error = ref('')
const confirmStop = ref(false)

// The plan's hours, days and gp go in the link too, so it can be described when it is pasted somewhere (null if the plan cannot be worked out).
function planSummary() {
  try {
    return summarizePlan({ goals: props.plan.goals, globalStrategy: props.plan.globalStrategy, gpValue: props.plan.gpValue, hoursPerDay: props.plan.hoursPerDay, hitpointsXp: hitpointsXp() })
  } catch {
    return null
  }
}

// The plan carried in the link itself. Only names the player when asked to.
const withName = ref(false)
const canName = computed(() => !!props.plan.player?.rsn)
const longUrl = computed(() => {
  const named = withName.value && canName.value
  const params = encodePlan({
    username: named ? props.plan.player.rsn : '',
    hoursPerDay: props.plan.hoursPerDay,
    goals: props.plan.goals,
    strategy: props.plan.globalStrategy,
    gpValue: props.plan.gpValue,
    budget: null,
    statsAt: named ? props.plan.statsAt : null,
    // The kind of account the plan is for goes in the link, so whoever opens it sees the same skills and methods.
    members: props.plan.members !== false,
    iron: props.plan.iron === true,
    build: props.plan.build || 'main',
    ironKind: props.plan.ironKind || 'standard',
    world: props.plan.world || 'normal',
    summary: planSummary(),
  })
  if (!named) params.set('from', 'share')
  return `${window.location.origin}/planner/new?${planQuery(params)}`
})
const publicUrl = computed(() => (current.value ? sharedPlansApi.pageUrl(current.value.slug) : ''))
// Once there is a short public link, that is the one to hand out.
const shareUrl = computed(() => publicUrl.value || longUrl.value)
const url = shareUrl
const cardSrc = computed(() => (current.value ? sharedPlansApi.cardUrl(current.value.slug, new Date(current.value.updatedAt).getTime()) : ''))
const text = computed(() => `${props.plan.name}: my OSRS training plan on TickGains`)
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(url.value)}&hashtags=OSRS,OldSchoolRuneScape`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(url.value)}&title=${encodeURIComponent(text.value)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'

async function publish() {
  busy.value = true
  error.value = ''
  try {
    const wasShared = !!current.value
    await share({ ...props.plan, hitpointsXp: hitpointsXp() }, mode.value)
    track(wasShared ? 'plan_share_updated' : 'plan_shared', { mode: mode.value, goals: props.plan.goals.length })
    showToast(wasShared ? 'Public copy updated.' : 'Your plan is public. Copy the link to share it.')
  } catch (err) {
    error.value = err?.message || 'Could not share the plan.'
  } finally {
    busy.value = false
  }
}
async function stopSharing() {
  busy.value = true
  try {
    await stop(current.value.slug)
    track('plan_share_stopped')
    showToast('Sharing is off. The link no longer works.')
    confirmStop.value = false
  } catch (err) {
    error.value = err?.message || 'Could not stop sharing.'
  } finally {
    busy.value = false
  }
}
async function copyLink() {
  track('plan_share', { method: 'copy_link', item: props.plan.name })
  try {
    await navigator.clipboard.writeText(url.value)
    showToast('Link copied!')
    return true
  } catch {
    showToast('Could not copy the link.')
    return false
  }
}
async function nativeShare() {
  track('plan_share', { method: 'native', item: props.plan.name })
  try {
    await navigator.share({ title: text.value, text: text.value, url: url.value })
  } catch {
    /* dismissed */
  }
}

// The plan's picture. It names the player only when "Include my player name" is on, the same as the link.
const blob = ref(null)
const previewUrl = ref('')
const imageFailed = ref(false)
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof ClipboardItem !== 'undefined'
let drawing = 0
const named = () => withName.value && canName.value
// The player's picture: the one they uploaded to their profile, or the pattern made from their name (the same ones the site shows).
const players = usePlayersStore()
const avatars = useAvatarsStore()
avatars.ensureLoaded()
// The plan's player's Hitpoints XP, when they are loaded here: combat plans count the Hitpoints still to come from it.
function hitpointsXp() {
  const key = String(props.plan.player?.rsn || '').toLowerCase()
  return players.players.find((x) => x.username.toLowerCase() === key)?.latest?.skills?.Hitpoints?.xp
}
function playerAvatar(name) {
  const key = String(name).toLowerCase()
  const p = players.players.find((x) => x.username.toLowerCase() === key)
  const version = (p && p.avatarV) || avatars.versions[key]
  return { url: version ? profilePageApi.avatarUrl(p?.username || name, version) : '', art: avatarFor(name) }
}
async function drawImage() {
  const run = ++drawing
  imageFailed.value = false
  try {
    // The list of uploaded profile pictures, so the photo is used when there is one.
    if (named()) await avatars.ensureLoaded().catch(() => {})
    if (run !== drawing) return
    const b = await drawPlanImage(planOverview(props.plan, { player: named() ? props.plan.player.rsn : '', live: props.live, hitpointsXp: hitpointsXp(), avatar: named() ? playerAvatar(props.plan.player.rsn) : null }))
    if (run !== drawing) return
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    blob.value = b
    previewUrl.value = URL.createObjectURL(b)
  } catch {
    if (run === drawing) imageFailed.value = true
  }
}
watch(withName, drawImage)
async function downloadImage() {
  if (!blob.value) return false
  track('plan_share', { method: 'download_image', item: props.plan.name })
  const result = await saveRouteImage(blob.value, planFileName(props.plan.name), { share: false })
  if (result === 'saved') showToast('Picture saved')
  return result === 'saved'
}
async function copyImage() {
  track('plan_share', { method: 'copy_image', item: props.plan.name })
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': Promise.resolve(blob.value) })])
    showToast('Image copied')
    return true
  } catch {
    // Older route: select the picture on the page and run the browser's own copy command (needs no clipboard permission).
    if (copyBySelection()) {
      showToast('Copied. If pasting shows nothing, use Download image.', 4200)
      return true
    }
    showToast('Your browser blocked copying here. Use Download image instead.')
    return false
  }
}
function copyBySelection() {
  const img = document.querySelector('.ps-image .share-modal-preview img')
  if (!img) return false
  const sel = window.getSelection()
  const before = sel.rangeCount ? sel.getRangeAt(0) : null
  try {
    const range = document.createRange()
    range.selectNode(img)
    sel.removeAllRanges()
    sel.addRange(range)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    sel.removeAllRanges()
    if (before) sel.addRange(before)
  }
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  document.addEventListener('keydown', onKey)
  drawImage()
  if (props.autoPublish && loggedIn.value && !current.value) publish()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  drawing++
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})
</script>
