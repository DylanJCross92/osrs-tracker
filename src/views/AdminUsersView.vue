<template>
  <div class="st">
    <header class="st-head">
      <div>
        <h1>User Management</h1>
        <p>Everyone who has signed up: whether they confirmed their email, which players they claimed, when they joined and were last seen, and how active they are.</p>
      </div>
      <div class="st-range" role="group" aria-label="Activity range">
        <button v-for="d in RANGES" :key="d" type="button" class="st-range-btn" :class="{ on: days === d }" :aria-pressed="days === d" @click="days = d">{{ d }} days</button>
      </div>
    </header>
    <AnnouncementPanel announcement-key="clan-wrapped-2026-12" />
    <AnnouncementPanel announcement-key="discord-bot-2026-12" />
    <AnnouncementPanel />
    <UsageSection :days="days" />
    <UsersList :days="days" @go="openVisitor" />
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats+admin-users.css'
import '@/assets/css/admin-users.css'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import UsersList from '@/components/admin/users/UsersList.vue'
import UsageSection from '@/components/admin/users/UsageSection.vue'
import AnnouncementPanel from '@/components/admin/users/AnnouncementPanel.vue'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'User Management', description: 'Accounts that have signed up.', path: '/admin/users', noindex: true })

const RANGES = [7, 30, 90]
const days = ref(30)
const router = useRouter()
// An account's steps open on the Visitors tab of the statistics page.
const openVisitor = (key) => router.push({ name: 'adminStats', query: { tab: 'visitors', v: key } })
</script>
