import { fileURLToPath, URL } from 'node:url'
import { defineConfig, createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { brotliCompressSync, gzipSync, constants as zlib } from 'node:zlib'

// After the build, write the calculator page text (titles, descriptions, guides) next to the bundle so the
// server can bake them into the HTML crawlers see. src/data/skillInfo.js stays the single source of truth.
function calculatorMeta() {
  return {
    name: 'tickgains-calculator-meta',
    apply: 'build',
    async closeBundle() {
      const mod = await import(new URL('./src/data/skillInfo.js', import.meta.url).href)
      const out = mod.SKILL_INFO.map((i) => ({
        slug: i.slug,
        name: i.name,
        category: i.category,
        short: i.short,
        lead: i.lead,
        guide: i.guide,
        title: mod.calculatorTitle(i),
        description: mod.calculatorDescription(i),
      }))
      const dir = fileURLToPath(new URL('./dist', import.meta.url))
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      writeFileSync(`${dir}/calculators.json`, JSON.stringify(out))

      // Goal pages (/calculators/agility/1-to-99) need the planner engine, which imports through the "@" alias,
      // so they are computed through a throwaway module loader rather than a plain import.
      const loader = await createServer({
        configFile: false,
        root: fileURLToPath(new URL('.', import.meta.url)),
        appType: 'custom',
        logLevel: 'silent',
        server: { middlewareMode: true, hmr: false, watch: null },
        resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
      })
      try {
        const goals = await loader.ssrLoadModule('/src/data/calculatorGoals.js')
        writeFileSync(`${dir}/calculator-goals.json`, JSON.stringify(goals.allGoalPages()))
        // What each skill's own calculator page states up front: time to 99 and every method.
        writeFileSync(`${dir}/calculator-summaries.json`, JSON.stringify(goals.allSkillSummaries()))
        // The XP table and the plan guide pages (/osrs-xp-table, /plans/max-cape) are computed the same way.
        const guides = await loader.ssrLoadModule('/src/data/planGuides.js')
        writeFileSync(`${dir}/plan-guides.json`, JSON.stringify(guides.allPlanGuides()))
        // The ranking pages (/rankings/fastest-99s) too.
        const rankings = await loader.ssrLoadModule('/src/data/rankings.js')
        writeFileSync(`${dir}/ranking-pages.json`, JSON.stringify(rankings.allRankings()))
        // The method comparison pages (/vs/motherlode-mine-vs-crashed-stars) too.
        const comparisons = await loader.ssrLoadModule('/src/data/comparisons.js')
        writeFileSync(`${dir}/comparison-pages.json`, JSON.stringify(comparisons.allComparisons()))
        // Training method pages (/methods/woodcutting/teak-trees) too.
        const methods = await loader.ssrLoadModule('/src/data/methodPages.js')
        writeFileSync(`${dir}/method-pages.json`, JSON.stringify(methods.allMethodPages()))
        // The picks at the top of each skill's page, the lists on /methods and the note under every page's figures.
        writeFileSync(
          `${dir}/method-extras.json`,
          JSON.stringify({ picks: Object.fromEntries(methods.methodHubs().map((h) => [h.slug, h.picks])), collections: methods.methodCollections(), rateNote: methods.RATE_NOTE }),
        )
        // The AFK guides and the money makers page (/afk, /money-making) too.
        const lists = await loader.ssrLoadModule('/src/data/trainingLists.js')
        writeFileSync(`${dir}/training-lists.json`, JSON.stringify(lists.allTrainingLists()))
        // The skill guide maps (/guides/farming) too.
        const guidePages = await loader.ssrLoadModule('/src/data/guides/pages.js')
        writeFileSync(`${dir}/guide-pages.json`, JSON.stringify(guidePages.allGuidePages()))
        // The quest pages (/quests/dragon-slayer-ii, /quests/xp/mining, /quests/all) too.
        const quests = await loader.ssrLoadModule('/src/data/questPages.js')
        writeFileSync(`${dir}/quest-pages.json`, JSON.stringify(quests.allQuestContent()))
        // What the site knows about each Grand Exchange item (uses, sources, related items) for the item pages.
        const itemUses = await loader.ssrLoadModule('/src/data/itemUses.js')
        writeFileSync(`${dir}/item-pages.json`, JSON.stringify(itemUses.allItemPages()))
        // The Wrapped page's questions.
        const wrapped = await loader.ssrLoadModule('/src/data/wrappedFaq.js')
        writeFileSync(`${dir}/wrapped-faq.json`, JSON.stringify(wrapped.WRAPPED_FAQ))
        const alternatives = await loader.ssrLoadModule('/src/data/wrappedAlternatives.js')
        writeFileSync(`${dir}/wrapped-alternatives.json`, JSON.stringify(alternatives.WRAPPED_ALTERNATIVES))
        const bingoPage = await loader.ssrLoadModule('/src/data/osrsBingo.js')
        writeFileSync(`${dir}/osrs-bingo.json`, JSON.stringify(bingoPage.OSRS_BINGO))
        const runelitePage = await loader.ssrLoadModule('/src/data/runelitePlugin.js')
        writeFileSync(`${dir}/runelite-plugin.json`, JSON.stringify(runelitePage.RUNELITE_PLUGIN))
        const clanImportPage = await loader.ssrLoadModule('/src/data/clanImport.js')
        writeFileSync(`${dir}/clan-import.json`, JSON.stringify(clanImportPage.CLAN_IMPORT))
        const clanWrappedPage = await loader.ssrLoadModule('/src/data/clanWrappedPage.js')
        writeFileSync(`${dir}/clan-wrapped-page.json`, JSON.stringify(clanWrappedPage.CLAN_WRAPPED_PAGE))
        const table = await loader.ssrLoadModule('/src/data/xpTable.js')
        writeFileSync(`${dir}/xp-table.json`, JSON.stringify(table.buildXpTable()))
      } finally {
        await loader.close()
      }
    },
  }
}

// After the build, write a brotli and a gzip copy of every JS and CSS file next to it (name.js.br, name.js.gz). The server sends those as they are
// (server/src/utils/precompressed.js) instead of compressing each file again for every visitor.
function precompressAssets() {
  return {
    name: 'tickgains-precompress',
    apply: 'build',
    closeBundle() {
      const dir = fileURLToPath(new URL('./dist/assets', import.meta.url))
      if (!existsSync(dir)) return
      for (const file of readdirSync(dir)) {
        if (!/\.(js|css)$/.test(file)) continue
        const body = readFileSync(`${dir}/${file}`)
        writeFileSync(`${dir}/${file}.br`, brotliCompressSync(body, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11, [zlib.BROTLI_PARAM_SIZE_HINT]: body.length } }))
        writeFileSync(`${dir}/${file}.gz`, gzipSync(body, { level: 9 }))
      }
    },
  }
}

export default defineConfig({
  plugins: [vue(), calculatorMeta(), precompressAssets()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
