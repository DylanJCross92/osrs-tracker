import { describe, expect, it } from 'vitest'
import { allQuestContent } from '@/data/questPages'
import { questPageBody, questSkillBody, questXpBody, questListBody } from '../../server/src/utils/questPagesHtml.js'

const content = allQuestContent()
const page = content.pages.find((p) => p.name === 'Dragon Slayer II')

describe('quest page HTML for crawlers', () => {
  it('writes a quest page with its needs, chain, rewards and links', () => {
    const html = questPageBody(page, content.checked)
    expect(html).toContain('<h1>Dragon Slayer II: requirements, rewards and time</h1>')
    expect(html).toContain('<li>75 Magic</li>')
    expect(html).toContain('<a href="/quests/legends-quest">')
    expect(html).toContain('Quests to finish first, in order')
    expect(html).toContain('<h2>Before you start</h2>')
    expect(html).toContain('<h3>Items to bring</h3>')
    expect(html).toContain('<li>A pickaxe</li>')
    expect(html).toContain('Barbarian Training')
    expect(html).toContain('<h2>About Dragon Slayer II</h2>')
    expect(html).toContain('<td>80000</td>'.replace('80000', '80,000'))
    expect(html).toContain('<h2>Common questions</h2>')
    expect(html).toContain('href="/quests/xp/smithing"')
    expect(html).not.toMatch(/undefined|NaN|\[object/)
  })

  it('escapes names and writes a quest with nothing to need as a sentence', () => {
    const cook = content.pages.find((p) => p.name === "Cook's Assistant")
    const html = questPageBody(cook, content.checked)
    expect(html).toContain('No skill levels, quest points or other quests are listed')
    expect(html).toContain('Cook&#39;s Assistant')
    expect(html).not.toContain("Cook's Assistant needs")
  })

  it('writes the hubs as lists of links', () => {
    const mining = content.hubs.find((h) => h.skill === 'Mining')
    expect(questSkillBody(mining)).toContain(`<a href="${mining.rows[0].path}">`)
    expect(questXpBody(content.index)).toContain('<a href="/quests/xp/mining">Mining</a>')
    expect(questXpBody(content.index)).toContain('Quests that give XP lamps')
    const all = questListBody(content.list)
    expect((all.match(/<li><a href="\/quests\//g) || []).length).toBe(content.pages.length)
  })
})
