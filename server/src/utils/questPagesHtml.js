// The quest pages (/quests/all, /quests/xp, /quests/xp/mining and /quests/dragon-slayer-ii) as plain HTML for crawlers and link previews: the same
// facts the page draws from (see src/data/questPages.js, which the build runs to write quest-pages.json). The app draws the real page once it loads.
import { escapeHtml } from './cardMeta.js'

const e = escapeHtml
const num = (n) => Number(n).toLocaleString('en-US')
const link = (path, name) => (path ? `<a href="${path}">${e(name)}</a>` : e(name))
const MORE = '<p><a href="/quests">Quest tracker</a> · <a href="/quests/all">Every quest</a> · <a href="/quests/xp">Quest XP by skill</a> · <a href="/planner">Account Planner</a> · <a href="/methods">Training methods</a></p>'
const WORTH_LEVELS = [30, 60, 80]

/** One quest's page. */
export function questPageBody(page, checked = '') {
  const need = [...page.own.map((r) => `${r.level} ${r.skill}`), ...(page.qpReq ? [`${num(page.qpReq)} quest points`] : [])]
  const gives = page.worth.length
    ? `<table><thead><tr><th>Skill</th><th>XP</th>${WORTH_LEVELS.map((l) => `<th>Worth at level ${l}</th>`).join('')}</tr></thead><tbody>${page.worth
        .map((w) => `<tr><td>${e(w.skill)}</td><td>${num(w.xp)}</td>${w.cells.map((c) => `<td>${c ? `${e(c.hoursText)} with ${e(c.method)}` : '-'}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`
    : ''
  const lamps = page.lamps.length ? `<ul>${page.lamps.map((l) => `<li>${e(l.text)} from a lamp${l.skills ? `: ${e(l.skills)}` : ''}</li>`).join('')}</ul>` : ''
  const opens =
    page.opens.quests.length || page.opens.methods.length
      ? `<h2>What it opens</h2>${page.opens.quests.length ? `<h3>Quests that need it</h3><ul>${page.opens.quests.map((o) => `<li>${link(o.path, o.name)}</li>`).join('')}</ul>` : ''}${
          page.opens.methods.length
            ? `<h3>Training methods that need it</h3><ul>${page.opens.methods.map((m) => `<li><a href="${m.path}">${e(m.name)}</a> (${e(m.skill)}, from level ${m.level}${m.via ? `, through ${e(m.via)}` : ''})</li>`).join('')}</ul>`
            : ''
        }`
      : ''
  const lines = (list) => `<ul>${list.map((l) => `<li>${e(l.t || l)}</li>`).join('')}</ul>`
  const extra = page.chain.levels.filter((l) => l.level > (page.own.find((o) => o.skill === l.skill)?.level || 0))
  const before = [
    page.start ? `<p>Where it starts: ${e(page.start)}</p>` : '',
    need.length ? `<h3>Skill levels and quest points</h3>${lines(need)}` : '',
    extra.length ? `<p>The quests before it also ask for ${e(extra.map((l) => `${l.level} ${l.skill}`).join(', '))}.</p>` : '',
    page.before.length
      ? `<h3>Quests to finish first, in order</h3><ol>${page.before.map((b) => `<li>${link(b.path, b.name)}</li>`).join('')}</ol><p>All ${page.chain.count} quests together take about ${e(page.chain.timeText)}.</p>`
      : '',
    page.items.length ? `<h3>Items to bring</h3>${lines(page.items)}` : '',
    page.other.length || page.note ? `<h3>Also</h3>${lines([...page.other, ...(page.note ? [page.note] : [])])}` : '',
    page.recommended.length ? `<h3>Recommended</h3>${lines(page.recommended)}` : '',
    page.kills.length ? `<h3>Enemies to defeat</h3>${lines(page.kills)}` : '',
  ].join('')
  return `<main><h1>${e(page.h1)}</h1><p>${e(page.lead)}</p>${page.story.length ? `<h2>About ${e(page.name)}</h2>${page.story.map((p) => `<p>${e(p)}</p>`).join('')}` : ''}<h2>Before you start</h2>${
    need.length || page.before.length ? '' : '<p>No skill levels, quest points or other quests are listed on the OSRS Wiki.</p>'
  }${before}${page.rewards.length || page.lamps.length || page.qp ? `<h2>What it gives</h2>${gives}${lamps}${page.qp ? `<p>${page.qp} quest point${page.qp === 1 ? '' : 's'}.</p>` : ''}${page.rewardNote ? `<p>${e(page.rewardNote)}</p>` : ''}` : ''}${opens}<h2>Common questions</h2>${page.faq
    .map((f) => `<h3>${e(f.q)}</h3><p>${e(f.a)}</p>`)
    .join('')}${
    page.related.quests.length
      ? `<h2>Other quests that give ${e(page.related.skill)} XP</h2><ul>${page.related.quests.map((r) => `<li>${link(r.path, r.name)}: ${num(r.xp)} XP</li>`).join('')}</ul><p><a href="${page.related.path}">All quests that give ${e(page.related.skill)} XP</a></p>`
      : ''
  }<p>The description, items and recommendations are the OSRS Wiki's words (CC BY-NC-SA 3.0)${checked ? `; facts last read ${e(checked)}` : ''}${page.wiki ? `: <a href="${e(page.wiki)}">${e(page.name)} on the OSRS Wiki</a>` : ''}.</p>${MORE}</main>`
}

/** /quests/xp/<skill>: every quest that gives that skill XP. */
export function questSkillBody(hub) {
  return `<main><h1>${e(hub.h1)}</h1><p>${e(hub.lead)}</p><ol>${hub.rows
    .map((r) => `<li><a href="${r.path}">${e(r.name)}</a>: ${e(r.xpText)}, about ${e(r.timeText)}${r.needs ? `, needs ${e(r.needs)}` : ''}${r.firsts ? `, ${r.firsts} quest${r.firsts === 1 ? '' : 's'} first (${e(r.chainTimeText)} in all)` : ''}</li>`)
    .join('')}</ol><p><a href="/quests/xp">Quest XP by skill</a></p>${MORE}</main>`
}

/** /quests/xp: the skills, and the lamp quests. */
export function questXpBody(index) {
  return `<main><h1>${e(index.h1)}</h1><p>${e(index.lead)}</p><h2>Pick a skill</h2><ul>${index.skills
    .map((s) => `<li><a href="${s.path}">${e(s.skill)}</a>: ${s.count} quests, ${num(s.total)} XP in all; the biggest is ${link(s.topPath, s.top)} (${e(s.topXp)})</li>`)
    .join('')}</ul><h2>Quests that give XP lamps</h2><ul>${index.lamps.map((l) => `<li><a href="${l.path}">${e(l.name)}</a>: ${e(l.lamps)}</li>`).join('')}</ul>${MORE}</main>`
}

/** /quests/all: every quest by difficulty. */
export function questListBody(list) {
  return `<main><h1>${e(list.h1)}</h1><p>${e(list.lead)}</p>${list.groups
    .map(
      (g) =>
        `<h2>${e(g.difficulty)}</h2><ul>${g.rows
          .map((r) => `<li><a href="${r.path}">${e(r.name)}</a>${r.length ? `, ${e(r.length.toLowerCase())}` : ''}${r.members ? '' : ', free to play'}${r.xpText ? `, gives ${e(r.gives)}` : ''}${r.needs ? `, needs ${e(r.needs)}` : ''}</li>`)
          .join('')}</ul>`,
    )
    .join('')}${MORE}</main>`
}
