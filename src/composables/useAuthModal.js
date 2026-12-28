import { reactive } from 'vue'

// The log in / sign up window. Opened from anywhere in the app (the router turns every in-app trip to /login or /signup into this), so a visitor
// never leaves the page they are on. `goTo` is set only when a page needs an account to open (the visitor is taken there once signed in).
export const authModal = reactive({ open: false, mode: 'login', goTo: '', reason: '' })

// `reason` says why an account is needed, shown above the form ("Log in to see the clans you belong to").
export function openAuthModal(mode = 'login', goTo = '', reason = '') {
  Object.assign(authModal, { open: true, mode: mode === 'signup' ? 'signup' : 'login', goTo, reason })
}
export function closeAuthModal() {
  authModal.open = false
}
