// What sets each theme apart besides its colours: what moves around the profile picture (drawn in themeAuras.js), in a few words. Words
// only, so the picker can say it without fetching the pictures.
const SKILLS = {
  Attack: 'clashing blades', Defence: 'circling shields', Strength: 'pumping weights', Hitpoints: 'beating hearts', Ranged: 'arrows flying past',
  Prayer: 'a halo and rising light', Magic: 'orbiting spell orbs', Cooking: 'steam over cooking fires', Woodcutting: 'falling leaves',
  Fletching: 'drifting feathers', Fishing: 'bubbles and a leaping fish', Firemaking: 'rising embers', Crafting: 'glinting gems',
  Smithing: 'a hammer throwing sparks', Mining: 'a swinging pickaxe and ore', Herblore: 'bubbling potions', Agility: 'speed streaks and footprints',
  Thieving: 'slipping coins', Slayer: 'skulls and watching eyes', Farming: 'sprouts under the sun', Runecraft: 'orbiting runes',
  Hunter: 'passing paw prints', Construction: 'saw, hammer and sawdust', Sailing: 'gulls over the waves',
}
const OTHERS = {
  midnight: 'moon and stars',
  plum: 'falling petals',
  stone: 'floating pebbles',
  firekeeper: 'flames and embers',
  eternal: 'a phoenix over the flames',
  total2000: 'veteran stars',
  billion: 'raining coins',
  combat126: 'crossed swords and sparks',
  maxed: 'fireworks',
}

/** A few words for what a theme draws around the picture ('' when there is no theme). */
export function signatureOf(theme) {
  if (!theme) return ''
  return (theme.skill ? SKILLS[theme.skill] : OTHERS[theme.key]) || ''
}
