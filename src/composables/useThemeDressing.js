import { computed, onScopeDispose, ref, watch } from 'vue'
import { profilePageApi } from '@/api/profilePage'
import { useFeatureNotice } from '@/composables/useFeatureNotice'
import { useThemeTip } from '@/composables/useThemeTip'
import { themeByKey } from '@/data/profileThemes'
import { forgetTryClaim, rememberTryClaim, tryClaim } from '@/utils/themeTryOn'
import { track } from '@/utils/analytics'

/**
 * The theme side of a profile page: the picker, what is being tried on, and the ways into it. The owner picks and saves; on an unclaimed
 * profile anyone can try themes on against that player's stats, and claim it to keep one.
 *
 * `claimFor` and `pageFor` name the player that `claim` and `page` were read for, so nothing here acts on the last profile's answers.
 */
export function useThemeDressing({ player, claim, claimFor, page, pageFor, hasOwnProfile, route, router, openClaim, claimOpen, showToast }) {
  const { dismiss: foundThemes } = useFeatureNotice()
  const themeOpen = ref(false)
  const themeStart = ref('')
  const themePreview = ref(null)
  const themePreviewLocked = ref(false)
  function previewTheme(key, locked = false) {
    themePreview.value = key
    themePreviewLocked.value = locked
  }

  const name = computed(() => player.value?.username || '')
  const claimRead = computed(() => !!claim.value && claimFor.value === name.value)
  const ready = computed(() => !!name.value && claimRead.value && pageFor.value === name.value)
  const isOwner = computed(() => claimRead.value && claim.value.mine === 'owner')
  const canTry = computed(() => claimRead.value && !claim.value.claimed)
  const canDress = computed(() => isOwner.value || canTry.value)
  const themeMode = computed(() => (isOwner.value ? 'owner' : 'try'))

  // The one-time "new" tip under the Theme button. An owner already wearing a theme has no need of it.
  const tip = useThemeTip()
  watch(
    [ready, canDress],
    ([isReady, can]) => {
      if (!isReady || !can) return
      if (page.value.theme) tip.found()
      else tip.offer()
    },
    { immediate: true },
  )
  watch(name, (_, before) => before && tip.hide())
  onScopeDispose(tip.hide)
  const themeTip = computed(() => tip.showing.value && ready.value && canDress.value && !themeOpen.value)

  /** Opens the picker, on `start` when a particular theme was offered. */
  function openThemes(start = '', from = 'header') {
    if (!ready.value || !canDress.value) return
    themeStart.value = start
    themeOpen.value = true
    // They have found the themes, so neither the note nor the tip has anything left to say.
    foundThemes()
    tip.found()
    if (isOwner.value) track('profile_theme_open', { from })
    else track('theme_try_open', { from, has_claim: !!hasOwnProfile.value })
  }

  /** Leaves the picker for the claim, keeping the try-on on the page behind it. */
  function claimFromTry({ theme = '', locked = false, picked = '' } = {}) {
    track('theme_try_claim', { theme: picked || 'classic', locked })
    rememberTryClaim(name.value, theme)
    themeOpen.value = false
    openClaim()
  }
  watch(claimOpen, (open) => {
    if (!open && !themeOpen.value) previewTheme(null)
  })

  // Another profile: whatever was being tried on stays behind.
  watch(name, () => {
    themeOpen.value = false
    previewTheme(null)
  })

  // A link can ask for the picker: ?themes=1, or ?themes=<theme key> to start on one. Used once.
  watch(
    [() => route.query.themes, ready],
    ([wanted, isReady]) => {
      if (!wanted || !isReady) return
      openThemes(themeByKey(String(wanted)) ? String(wanted) : '', 'link')
      const query = { ...route.query }
      delete query.themes
      router.replace({ query })
    },
    { immediate: true },
  )

  // The profile is theirs now: put on the theme they claimed it for, unless they have chosen one since.
  watch(
    [ready, isOwner],
    async ([isReady, owner]) => {
      if (!isReady || !owner) return
      const who = name.value
      const waiting = tryClaim(who)
      if (!waiting) return
      forgetTryClaim(who)
      const theme = themeByKey(waiting.theme)
      if (!theme || page.value.theme) return
      try {
        const saved = await profilePageApi.save(who, { theme: theme.key })
        if (name.value !== who) return
        page.value = saved
        track('profile_theme', { theme: theme.key, from: 'theme_try' })
        showToast(`Your ${theme.name} theme is on.`)
      } catch {
        // It can still be picked by hand.
      }
    },
    { immediate: true },
  )

  return { themeOpen, themeStart, themePreview, themePreviewLocked, previewTheme, themeMode, canTry, canDress, openThemes, claimFromTry, themeTip, closeThemeTip: tip.hide }
}
