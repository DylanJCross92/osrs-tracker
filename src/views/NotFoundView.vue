<template>
  <div class="calc-dir planner">
    <section class="card calc-dir-hero">
      <div class="calc-dir-hero-main">
        <h1>Page not found</h1>
        <p class="calc-lead">There is nothing at this address. It may have moved, or the link may have a typo.</p>
        <p class="calc-lead">
          Try the <RouterLink to="/">home page</RouterLink>, look up a player from the search box above, or open the
          <RouterLink to="/planner">Account Planner</RouterLink>, the <RouterLink to="/calculators">skill calculators</RouterLink>,
          <RouterLink to="/methods">training methods</RouterLink> or <RouterLink to="/items">Grand Exchange prices</RouterLink>.
        </p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Page not found', description: 'This page does not exist on TickGains.', path: '/', noindex: true })
</script>
