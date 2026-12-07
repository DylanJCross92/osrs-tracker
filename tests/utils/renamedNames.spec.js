// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useRenamedNames } from '@/composables/useRenamedNames'
import { useRivals } from '@/composables/useRivals'
import { recentSearches, recordRecent } from '@/composables/useRecentPlayers'
import { useRequirements } from '@/composables/useRequirements'
import { profileEntry, saveProfileEntry } from '@/utils/profilePrefs'

describe('what a browser saved under an old name', () => {
  beforeEach(() => {
    localStorage.clear()
    const { clearMe, rivals } = useRivals()
    clearMe()
    rivals.value = []
  })

  it('follows a player to their new name', async () => {
    const { setMe, addRival, me, rivals } = useRivals()
    setMe('Old Name')
    addRival('Friend')
    addRival('oldname2')
    recordRecent({ username: 'Old Name', displayName: 'Old Name' })
    saveProfileEntry('Old Name', { members: false, hours: 3 })
    const req = useRequirements()
    req.setCharacter('Old Name')
    req.setQuestDone('Cook\'s Assistant', true)
    await nextTick()

    useRenamedNames().applyRename('Old Name', 'New Name')
    await nextTick()

    expect(me.value).toBe('New Name')
    expect(rivals.value).toEqual(['Friend', 'oldname2'])
    expect(recentSearches()[0].username).toBe('New Name')
    expect(profileEntry('New Name')).toEqual({ members: false, hours: 3 })
    expect(profileEntry('Old Name')).toBeNull()
    expect(req.character.value).toBe('new-name')
    expect(req.questState("Cook's Assistant")).toBe('have')
  })

  it('moves a rival too, and leaves other names alone', async () => {
    const { addRival, rivals } = useRivals()
    addRival('Rival One')
    addRival('Someone')
    useRenamedNames().applyRename('rival one', 'Rival Two')
    expect(rivals.value).toEqual(['Rival Two', 'Someone'])
  })

  it('can be applied twice, or to a name that did not change, without harm', async () => {
    const { setMe, me } = useRivals()
    setMe('Same')
    const { applyRename } = useRenamedNames()
    applyRename('Same', 'same')
    applyRename('Nobody', 'Else')
    applyRename('', 'x')
    expect(me.value).toBe('Same')
    applyRename('Same', 'Next')
    applyRename('Same', 'Next')
    expect(me.value).toBe('Next')
  })
})
