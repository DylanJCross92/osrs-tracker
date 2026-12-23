<template>
  <div class="card info-page">
    <h1>Terms of Service</h1>
    <p class="info-updated">Last updated December 22, 2026. The short version: TickGains is a free fan-made tool, use it fairly, and don't rely on it for anything that matters.</p>
    <h2>Using TickGains</h2>
    <p>
      By using the TickGains website, its RuneLite plugin or its Discord bot (together, "TickGains") you agree to these terms. If you do not agree, please do not use it.
      You do not need an account to look up players. Accounts are optional, and how we handle your data is explained in the <RouterLink to="/privacy">privacy policy</RouterLink>.
    </p>
    <h2>Not affiliated with Jagex</h2>
    <p>
      TickGains is a fan-made tool. It is not affiliated with or endorsed by Jagex Ltd. Old School RuneScape and RuneLite are the property of their owners.
      TickGains never asks for your OSRS login, and it cannot change anything on your OSRS account.
    </p>
    <h2>Where the data comes from</h2>
    <p>
      Player stats come from the public OSRS hiscores, with older history imported from Wise Old Man where available. Grand Exchange prices come from public price feeds.
      XP per hour, GP per hour and the time estimates in the planner and calculators are estimates from community figures, not guarantees. They can be wrong or out of date.
    </p>
    <h2>Accounts</h2>
    <ul>
      <li>Keep your password to yourself. You are responsible for what happens under your account.</li>
      <li>Claiming a player is only for the account's own owner. Do not claim a name that is not yours, and do not use a claim to impersonate someone.</li>
      <li>You can ask us to delete your account and its data on the <RouterLink to="/contact">contact page</RouterLink>. We may close an account that breaks these terms.</li>
    </ul>
    <h2>What you add</h2>
    <p>
      If you add a bio, goals or a picture to a claimed profile, or send feedback, you are responsible for it and you keep the rights to it.
      You allow TickGains to show it on the site, to the audience it is meant for, for as long as you leave it there. Profiles are public, so do not put anything private in them.
      Site admins can remove content that is unlawful, abusive or breaks these terms.
    </p>
    <h2>Fair use</h2>
    <p>Please do not:</p>
    <ul>
      <li>overload or attack the service, scrape it faster than a person reasonably would, or try to get around limits;</li>
      <li>try to get into accounts, data or systems that are not yours;</li>
      <li>use TickGains to harass, impersonate or target other people;</li>
      <li>use the Discord bot to spam a server, or in a way that breaks Discord's own terms.</li>
    </ul>
    <p>We may limit or block access that does.</p>
    <h2>The Discord bot</h2>
    <p>
      The bot answers slash commands you use, and it only sees what you type into them. It is free, and it can be changed, limited or turned off at any time.
      Commands are rate limited. Using it also means following <a href="https://discord.com/terms" target="_blank" rel="noopener">Discord's terms</a>.
    </p>
    <h2>No guarantees</h2>
    <p>
      TickGains is free and run by one person in their spare time. It is provided as it is, without any promise that it will be accurate, always available or free of mistakes.
      Things may change, break or be removed, including features, plans and saved data, so keep a note of anything you cannot afford to lose.
      To the extent the law allows, we are not liable for any loss that comes from using TickGains, including decisions made in the game from its figures.
    </p>
    <h2>Changes</h2>
    <p>We may update these terms as TickGains changes. The date at the top shows when they last changed, and using TickGains after that means you accept the new version.</p>
    <h2>Contact</h2>
    <p>Questions about these terms? Use the <RouterLink to="/contact">contact page</RouterLink>.</p>
  </div>
</template>

<script setup>
import { setPageMeta } from '@/utils/pageMeta'
setPageMeta({ title: 'Terms of Service', description: 'The terms for using TickGains, its RuneLite plugin and its Discord bot: a free fan-made OSRS tool, not affiliated with Jagex.', path: '/terms' })
</script>
