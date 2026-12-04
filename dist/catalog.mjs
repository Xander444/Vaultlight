export const CATEGORIES = {
  weapon: 'Weapons', armor: 'Armor', potion: 'Draughts', scroll: 'Sigils',
  ring: 'Rings', wand: 'Relic rods', food: 'Provisions', pack: 'Pack upgrades', treasure: 'Treasures'
};
export const PALETTE = [
  '#a948df', '#4fd3a0', '#e9684f', '#66adf1', '#dda543', '#e978ab', '#77c6db',
  '#add464', '#ae76ee', '#e68a46', '#8c9ef0', '#ded589', '#8d929c', '#55b7b5',
  '#ad684a', '#e2e1d5', '#b8d77d', '#cf76b8'
];
const items = Object.create(null);
function add(type, rows) {
  for (const [index, row] of rows.entries()) {
    const [id, name, description, art, stats = {}] = row;
    items[id] = { id, name, type, description, art, hue: (index * 53) % 360, tint: PALETTE[index % PALETTE.length], ...stats };
  }
}
add('weapon', [
  ['hammer', 'Bellwarden Mace', 'A reliable flanged weapon with good reach.', 'mace', { power: 9, rate: .51, range: 1.65 }],
  ['sword', 'Watchman Blade', 'A quick iron blade with a three-hit combo, a dash strike, and a chargeable Ember Sweep.', 'sword', { power: 7, rate: .39, range: 1.67 }],
  ['bow', 'Yew Recurve', 'Fires broadheads. Without ammunition you can still strike with its stave.', 'bow', { power: 10, rate: .59, range: 8, shot: true, ammo: 'arrow' }],
  ['arrow', 'Broadhead Bundle', 'Ammunition for bows and crossbows. Can also be thrown in a pinch.', 'arrow', { power: 5, rate: .36, range: 4, stack: 8, shot: true, consumable: true, hue: 30 }],
  ['knife', 'Grave Knife', 'A short blade that strikes very quickly.', 'knife', { power: 5, rate: .24, range: 1.35 }],
  ['greatblade', 'Gatebreaker', 'A heavy two-handed sword with a slower combo and a longer dash strike.', 'greatblade', { power: 17, rate: .75, range: 2.13, arc: .22, min: 3 }],
  ['dart', 'Barbed Needles', 'A stack of short-range throwing needles that slows its target.', 'dart', { power: 8, rate: .31, range: 5, stack: 7, shot: true, consumable: true, slow: true }],
  ['disc', 'Razor Discs', 'Throwing discs that can cut through two foes.', 'disc', { power: 12, rate: .4, range: 6, stack: 5, shot: true, consumable: true, pierce: true }],
  ['spear', 'Ash Pike', 'A long thrusting weapon that keeps opponents farther away.', 'spear', { power: 10, rate: .54, range: 2.65, arc: .75 }],
  ['axe', 'Headsman Axe', 'A heavy bearded axe. Wide swings cut through groups.', 'axe', { power: 14, rate: .62, range: 1.84, arc:.24, min:2 }],
  ['rapier', 'Ivory Rapier', 'A light, precise blade built for fast thrusts.', 'rapier', { power: 7, rate: .26, range: 2.02, arc:.73, min:3 }],
  ['crossbow', 'Ironwind Crossbow', 'A slow-reloading weapon with a piercing shot. Uses broadheads.', 'ironwind', { power: 15, rate: .83, range: 9.3, shot:true, pierce:true, ammo:'arrow', min:5 }],
  ['sickle', 'Pale Sickle', 'A short crescent blade that can drag foes out of position.', 'sickle', { power: 10, rate: .4, range: 1.64, min:6 }],
  ['halberd', 'Sunken Halberd', 'A long polearm with a slow, sweeping strike.', 'halberd', { power: 16, rate: .68, range: 2.54, arc:.48, min:9 }],
  ['sling', 'Ashcord Sling', 'Hurls scavenged stones. Its basic shot needs no item in the pack.', 'sling', { power: 6, rate: .48, range: 5.4, shot:true, projectile:'stone', min:1 }]
]);
export const WEAPON_SPECIALS = {
  hammer: { name:'Bell Toll', description:'Strike the floor to knock back and stagger enemies all around you.',
    shape:'ring', tint:'#edb06d', range:2.2, power:1.32, charge:.32, cooldown:4, wind:.11, stagger:.42 },
  sword: { name:'Ember Sweep', description:'Slash in a wide arc. A full charge staggers lighter foes.',
    shape:'arc', tint:'#ffc56c', range:2.54, power:1.74, half:1.8, charge:.48, cooldown:3.6, wind:.105, stagger:.31 },
  bow: { name:'Split Volley', description:'Loose three arrows in a fan using one broadhead.',
    shape:'shot', tint:'#a9dca9', shot:'arrow', spread:[-.27,0,.27], range:8.5, power:.96, charge:.4, cooldown:3.1, wind:.075, ammo:'arrow' },
  arrow: { name:'Pinning Shot', description:'Throw a broadhead through up to three foes and slow each one.',
    shape:'shot', tint:'#86d2ef', shot:'pin', pierce:3, range:6.5, power:1.66, charge:.27, cooldown:3.1, wind:.07, slow:4.2 },
  knife: { name:'Slip Cut', description:'Lunge and stab the first foe you reach. Attacks from behind deal extra damage.',
    shape:'line', tint:'#9de4d0', range:1.78, width:.55, power:1.7, charge:.24, cooldown:2.7, wind:.07, lunge:1.14, backstab:1.6, single:true },
  greatblade: { name:'Gravesplitter', description:'Slam the blade down to send a stagger through a long strip of the floor.',
    shape:'line', tint:'#fa945f', range:3.95, width:.88, power:1.5, charge:.63, cooldown:4.7, wind:.18, stagger:.5 },
  dart: { name:'Venom Fan', description:'Scatter five poisoned needles. Enemies they hit take damage over time.',
    shape:'shot', tint:'#b0e06e', shot:'venom', spread:[-.42,-.21,0,.21,.42], range:5.8, power:.76, charge:.31, cooldown:3.55, wind:.08, poison:3.7 },
  disc: { name:'Returning Disc', description:'Throw a disc that flies back to you, cutting enemies on both passes.',
    shape:'shot', tint:'#dbacf9', shot:'returning', returning:true, range:5.4, power:1.18, charge:.34, cooldown:3.8, wind:.08 },
  spear: { name:'Pike Rush', description:'Drive forward behind the pike and push foes out of its path.',
    shape:'line', tint:'#b3dcee', range:3.15, width:.56, power:1.39, charge:.38, cooldown:3.5, wind:.095, lunge:.84, knockback:.86 },
  axe: {name:'Red Harvest', description:'A heavy arc leaves wounds that keep dealing damage.', shape:'arc', tint:'#ff8970', range:2.85, half:1.42, power:1.34, charge:.46, cooldown:3.9, wind:.16, poison:3.2},
  rapier: {name:'Silver Feint', description:'Slip forward, briefly avoid strikes, and deal extra damage from behind.', shape:'line', tint:'#d0ddff', range:2.3, width:.42, power:1.7, charge:.22, cooldown:2.8, wind:.06, lunge:1.35, guard:.27, backstab:1.65, single:true},
  crossbow: {name:'Thunderhead', description:'Fire a single broadhead that bursts for splash damage on impact.', shape:'shot', tint:'#ffa968', shot:'fire', range:10.4, power:1.52, charge:.56, cooldown:4.3, wind:.10, ammo:'arrow'},
  sickle: {name:'Hook and Reap', description:'Drag targets in a broad arc toward you, then leave them slowed.', shape:'arc', tint:'#c9aafa', range:3.35, half:1.5, power:1.32, charge:.34, cooldown:3.4, wind:.10, knockback:-.70, slow:2.1},
  halberd: {name:'Bulwark', description:'Sweep a wide circle, push foes back, and briefly guard against damage.', shape:'ring', tint:'#f9d48c', range:3.05, power:1.23, charge:.51, cooldown:4.5, wind:.14, knockback:1.04, guard:.75},
  sling: {name:'Stoneburst', description:'Scatter five piercing stones in a fan.', shape:'shot', tint:'#a9dce2', shot:'stone', range:6.4, power:.93, charge:.38, cooldown:3.3, wind:.07, pierce:2, spread:[-.38,-.19,0,.19,.38]}
};
export const RELICS = {
  cinder: {name:'Cinder Wake', glyph:'ember', tint:'#ed9463', description:'Ember Sweep leaves a burning arc for three seconds.'},
  secondCut: {name:'Second Cut', glyph:'swords', tint:'#dba9ee', description:'Returning Disc splits into two weaker discs on its way back.'},
  lastInch: {name:'Last Inch', glyph:'dodge', tint:'#9ddbc4', description:'Dash through an enemy hit to make your next weapon attack 45% stronger for four seconds.'},
  waystone: {name:'Waystone', glyph:'compass', tint:'#a9d6ee', description:'Your map marks stairs, supply altars, and opened shortcuts as soon as you enter a floor.'},
  salt: {name:'Bitter Salt', glyph:'shield', tint:'#d5ccc0', description:'The first trap you trigger on each floor breaks harmlessly.'},
  tithe: {name:'Grave Tithe', glyph:'food', tint:'#d6ba81', description:'Restore seven satiety for every four enemies you defeat after taking this relic.'},
  heart: {name:'Marrow Heart', glyph:'heart', tint:'#eb998b', description:'Gain 18 maximum vitality and heal 18 immediately.'},
  carapace: {name:'Iron Carapace', glyph:'shield', tint:'#c4d2de', description:'Take two less damage from direct enemy hits.'},
  edge: {name:'Honed Oath', glyph:'swords', tint:'#ffae7f', description:'Deal 15% more damage with basic weapon attacks.'},
  focus: {name:'Searing Focus', glyph:'ember', tint:'#eab37e', description:'Deal 20% more damage with charged weapon abilities.'},
  quicken: {name:'Quickening Knot', glyph:'dodge', tint:'#91d6c0', description:'Weapon abilities charge 22% faster.'},
  echo: {name:'Echo Coil', glyph:'ember', tint:'#afa6ef', description:'Weapon abilities recover 19% faster.'},
  stride: {name:'Windstep', glyph:'dodge', tint:'#8dccf2', description:'Dash charges refill 20% faster.'},
  ration: {name:'Winter Ration', glyph:'food', tint:'#e1c58b', description:'Satiety drains 22% more slowly.'},
  remedy: {name:'Apothecary Seal', glyph:'heart', tint:'#cde39c', description:'Rose Remedy and Sunroot Elixir heal 30% more.'},
  quarry: {name:'Hunter’s Eye', glyph:'compass', tint:'#ddcaa0', description:'Your first damaging hit against each enemy is 25% stronger.'},
  marrow: {name:'Marrow Thread', glyph:'heart', tint:'#d28fba', description:'Recover two vitality whenever you defeat a dungeon foe or boss.'},
  fleet: {name:'Soft Tread', glyph:'dodge', tint:'#98e6cb', description:'Move 12% faster outside a dash.'},
  grit: {name:'Vigil Stone', glyph:'shield', tint:'#e0c3a3', description:'Trap damage is reduced by a third.'},
  resolve: {name:'Torchbearer’s Vow', glyph:'lantern', tint:'#e8ba7d', description:'Deal 18% more weapon damage while carrying the Vaultlight.'}
};
add('armor', [
  ['leather', 'Wayfarer Hide', 'Light protection that leaves movement unhindered.', 'leather', { guard: 1, weight: 0 }],
  ['ringmail', 'Loopcoat', 'Leather threaded with metal rings.', 'ringmail', { guard: 2, weight: .025 }],
  ['studded', 'Rivet Hide', 'Reinforced hide with very little drag.', 'studded', { guard: 2, weight: .012 }],
  ['scale', 'Tarnished Scale', 'Overlapping scales deflect glancing strikes.', 'scale', { guard: 3, weight: .05 }],
  ['chain', 'Crypt Chain', 'Dense interlinked mail for close fighting.', 'mail', { guard: 4, weight: .075, min: 2 }],
  ['splint', 'Palestripe Harness', 'Long splints make heavy blows easier to weather.', 'splint', { guard: 5, weight: .105, min: 3 }],
  ['banded', 'Vault Banded Coat', 'Banded steel with lighter joints.', 'banded', { guard: 5, weight: .087, min: 4 }],
  ['plate', 'Iron Regent Plate', 'The strongest armor. Its weight slows footwork.', 'plate', { guard: 6, weight: .13, min: 5 }]
]);
add('potion', [
  ['muddle', 'Tangle Draught', 'Reverses your movement for six seconds.'],
  ['visions', 'Glassdream', 'Fractures your vision for twelve seconds.'],
  ['poison', 'Black Bile', 'Weakens you and deals poison damage over time.'],
  ['might', 'Furnace Blood', 'Increases your strength for the rest of the expedition.'],
  ['truesight', 'Veilbreaker Tonic', 'Exposes elusive enemies and hidden traps on this floor.'],
  ['heal', 'Rose Remedy', 'Restores 25 vitality and clears blindness.'],
  ['senseFoes', 'Pulse of Quarry', 'Marks living foes on the map for this floor.'],
  ['senseLoot', 'Glimmerwater', 'Marks loot and unopened chests on the map.'],
  ['rank', 'Dawn Vintage', 'Immediately advances your level.'],
  ['greaterHeal', 'Sunroot Elixir', 'Restores 48 vitality and clears poison, blindness and confusion.'],
  ['haste', 'Fleetglass', 'Increases movement and attack speed for eighteen seconds.'],
  ['restore', 'Cinder Wash', 'Neutralizes poison and restores lost strength.'],
  ['blind', 'Nightink', 'Shrinks your sight for ten seconds.'],
  ['float', 'Nimbus Draught', 'Lets you cross floor traps safely for eighteen seconds.']
]);
add('scroll', [
  ['bewilder', 'Sigil of False Footsteps', 'Confuses the foes around you.'],
  ['map', 'Cartographer’s Seal', 'Reveals the floor plan and stairs.'],
  ['hold', 'Seal of Still Iron', 'Roots enemies around you in place.'],
  ['slumber', 'Lull of the Hollow', 'Leaves you helpless for four seconds.'],
  ['forgeArmor', 'Mark of the Armorer', 'Raises the guard of equipped armor and lifts its curse.'],
  ['idPotion', 'Key to the Vial', 'Identifies all carried draughts.'],
  ['idScroll', 'Key to the Ink', 'Identifies all carried sigils.'],
  ['idWeapon', 'Key to the Edge', 'Identifies the properties of all carried weapons.'],
  ['idArmor', 'Key to the Shell', 'Identifies the properties of all carried armor.'],
  ['idRelic', 'Key to the Hidden', 'Identifies carried rings and relic rods.'],
  ['fear', 'Writ of Exile', 'Drives nearby enemies away for seven seconds.'],
  ['senseFood', 'Forager’s Mark', 'Marks all provisions on this floor.'],
  ['blink', 'Folded Road', 'Transports you to a random clear room.'],
  ['forgeWeapon', 'Mark of the Bladesmith', 'Strengthens the equipped weapon and lifts its curse.'],
  ['summon', 'Grave Invitation', 'Calls a hostile creature to a nearby tile.'],
  ['cleanse', 'Writ of Release', 'Removes curses from every item in your pack.'],
  ['alarm', 'Clamor Script', 'Rouses all foes on the floor.'],
  ['sealArmor', 'Rustward Seal', 'Protects equipped armor from corrosion.']
]);
add('ring', [
  ['guardRing', 'Bastion Band', 'Absorbs two points of damage from every hit.', null, { passive: 'guard' }],
  ['mightRing', 'Kiln Loop', 'Adds three damage to each weapon strike.', null, { passive: 'strength' }],
  ['sustainRing', 'Rootstone Ring', 'Prevents strength loss from poison and enemy attacks.', null, { passive: 'sustain' }],
  ['searchRing', 'Wayfinder Coil', 'Reveals and marks traps across a wider area.', null, { passive: 'search' }],
  ['visionRing', 'Ring of Clear Glass', 'Reveals enemies that can vanish.', null, { passive: 'vision' }],
  ['plainRing', 'Gilder’s Ring', 'A beautifully made ring with no magical effect.', null],
  ['alarmRing', 'Howling Band', 'Enemies sense you from much farther away.', null, { passive: 'alarm' }],
  ['skillRing', 'Fencer’s Loop', 'Reduces the cooldown of every weapon attack.', null, { passive: 'dex' }],
  ['hurtRing', 'Redtooth Band', 'Raises each weapon strike’s damage by four.', null, { passive: 'damage' }],
  ['regenRing', 'Greenheart Ring', 'Slowly restores vitality when you are fed.', null, { passive: 'regen' }],
  ['hungerRing', 'Winterbean Ring', 'Slows the rate at which your satiety drains.', null, { passive: 'hunger' }],
  ['jumpRing', 'Fractured Orbit', 'Occasionally sends you to a different room.', null, { passive: 'blink' }],
  ['quietRing', 'Mothshadow Ring', 'Reduces the distance from which foes detect you.', null, { passive: 'stealth' }],
  ['rustRing', 'Saltproof Band', 'Prevents armor corrosion while equipped.', null, { passive: 'rust' }]
]);
add('wand', [
  ['lamp', 'Rod of False Dawn', 'Expands lantern light and reveals the nearby floor.'],
  ['vanish', 'Rod of Hollow Air', 'Makes its target invisible until it takes damage or the effect expires.'],
  ['shock', 'Rod of Stormglass', 'A bolt of lightning that can strike three targets.'],
  ['fire', 'Rod of Red Cinders', 'A burning bolt bursts for damage around its target.'],
  ['ice', 'Rod of White Rime', 'A freezing bolt damages and slows its target.'],
  ['change', 'Rod of Borrowed Faces', 'Transforms a lesser foe into another creature.'],
  ['bolt', 'Rod of the Needle Star', 'Fires a fast, precise magical projectile.'],
  ['speedFoe', 'Rod of Quick Iron', 'Speeds an enemy for ten seconds.'],
  ['slowFoe', 'Rod of Heavy Hours', 'Greatly slows an enemy for ten seconds.'],
  ['drain', 'Rod of the Siphon', 'Drains nearby foes at the cost of some of your own vitality.'],
  ['dud', 'Rod of Old Driftwood', 'Its charged core is entirely inert.'],
  ['send', 'Rod of the Far Gate', 'Sends a lesser foe to a distant room.'],
  ['pull', 'Rod of the Near Gate', 'Pulls an enemy close to you.'],
  ['nullify', 'Rod of Quiet Bells', 'Disables a foe’s special abilities and deals a little damage.']
]);
add('food', [
  ['bread', 'Saltbread', 'Restores 40 satiety.', 'bread', { nutrition: 40 }],
  ['fruit', 'Copper Pear', 'Restores 29 satiety and 5 vitality.', 'fruit', { nutrition: 29, hue: 50 }]
]);
add('pack', [
  ['satchel', 'Leather Satchel', 'Adds four pack slots when picked up. The space lasts for the rest of the expedition.', 'satchel', { slots:4, tint:'#d5a570' }],
  ['fieldPack', 'Expedition Rucksack', 'Adds eight pack slots when picked up. The space lasts for the rest of the expedition.', 'rucksack', { slots:8, tint:'#a8ba8c' }]
]);
add('treasure', [
  ['coin', 'Ossuary Gold', 'Spend at merchants and supply altars, or carry it out for a higher score.', 'coin'],
  ['light', 'The Vaultlight', 'Carry this lantern to the surface. It draws every living enemy on the current floor toward you.', 'lantern']
]);

export const ITEMS = Object.freeze(items);
export const ITEM_LIST = Object.values(ITEMS);
export const MYSTERY = new Set(['potion', 'scroll', 'ring', 'wand']);
export const ART = { potion: 'vial', scroll: 'scroll', ring: 'ring', wand: 'wand' };
export const APPEARANCES = {
  potion: ['Violet','Jade','Crimson','Azure','Ochre','Rose','Pale blue','Lime','Lilac','Amber','Indigo','Ivory','Smoky','Teal'],
  scroll: ['Crossed','Gilded','Threefold','Ash-marked','Frost','Coiled','Hooked','Silver','Twinned','Greenwax','Obsidian','Moonlit','Burnt','Redwax','Hollow','Broken','Sable','Threadbound'],
  ring: ['Amethyst','Jade','Garnet','Sapphire','Topaz','Rose quartz','Aquamarine','Peridot','Spinel','Carnelian','Lapis','Pearl','Onyx','Turquoise'],
  wand: ['Alder','Ivywood','Cherry','Rowan','Hawthorn','Plumwood','Ashwood','Birch','Purpleheart','Cedar','Blackthorn','Bone','Ebony','Willow']
};
export const SINGULAR = { potion: 'vial', scroll: 'sigil', ring: 'ring', wand: 'rod' };
export const FOES = [
  { id: 'mite', name: 'Carrion Mite', hp: 17, damage: 5, speed: 2.2, color: '#ae5239', xp: 7, reach: .87, wind: .33, size: .66 },
  { id: 'husk', name: 'Bell Husk', hp: 22, damage: 7, speed: 1.66, color: '#a18d6b', xp: 10, reach: 1, wind: .45 },
  { id: 'wisp', name: 'Censer Wisp', hp: 19, damage: 7, speed: 1.34, color: '#68b0bc', xp: 12, range: 6, wind: .65, size: .78 },
  { id: 'leech', name: 'Marrow Leech', hp: 33, damage: 8, speed: 1.95, color: '#8eb158', xp: 14, reach: 1.1, wind: .42, trait: 'poison' },
  { id: 'moth', name: 'Grave Moth', hp: 29, damage: 10, speed: 2.6, color: '#9c83c3', xp: 16, reach: .95, wind: .34, trait: 'veil', size: .86 },
  { id: 'knight', name: 'Chapel Sentry', hp: 53, damage: 12, speed: 1.53, color: '#986c55', xp: 23, reach: 1.64, wind: .62, size: 1.18, trait: 'rust' },
  { id: 'oracle', name: 'Cinder Oracle', hp: 39, damage: 11, speed: 1.47, color: '#c78340', xp: 24, range: 7, wind: .7 },
  { id: 'shade', name: 'Shroud Stalker', hp: 43, damage: 13, speed: 2.73, color: '#7e88ca', xp: 24, reach: 1.33, wind: .37, trait: 'weak' },
  { id: 'warden', name: 'The Hollow Warden', hp: 186, damage: 16, speed: 1.85, color: '#e2a75e', xp: 82, reach: 2.1, wind: .74, size: 1.65, boss: true },
  { id:'bellkeeper', name:'The Bellkeeper', hp:135, damage:12, speed:1.45, color:'#d2a267', xp:65, reach:2.2, size:1.65, boss:true },
  { id:'floodmother', name:'The Floodmother', hp:171, damage:13, speed:1.62, color:'#68d7bf', xp:88, reach:2.15, size:1.7, boss:true },
  { id:'glassbishop', name:'The Glass Bishop', hp:205, damage:14, speed:1.43, color:'#b1a8fa', xp:110, reach:2.2, size:1.65, boss:true },
  { id:'cinderstag', name:'The Cinder Stag', hp:231, damage:15, speed:2.05, color:'#f07e54', xp:132, reach:2.3, size:1.57, boss:true },
  { id:'palejudge', name:'The Pale Judge', hp:268, damage:16, speed:1.7, color:'#d5d9cf', xp:154, reach:2.32, size:1.7, boss:true }
];
export const THEMES = [
  { name: 'The Ossuary', stone: '#67685a', floor: '#485052', light: '#f5b471', haze: '#161711', inlay:'#8c744f' },
  { name: 'The Weeping Halls', stone: '#4a6866', floor: '#324b49', light: '#91e2cb', haze: '#101c1d', inlay:'#638d82' },
  { name: 'The Soot Archive', stone: '#725450', floor: '#4d393d', light: '#f09769', haze: '#1b131a', inlay:'#a47854' },
  { name: 'The Sepulcher', stone: '#615a75', floor: '#3c3852', light: '#c9b2f7', haze: '#171522', inlay:'#8776a4' },
  { name: 'The Pale Court', stone: '#81775f', floor: '#59513f', light: '#f2dfae', haze: '#1b1a15', inlay:'#9c8553' },
  { name: 'The Hollow Vault', stone: '#574970', floor: '#363448', light: '#d1a3f4', haze: '#161123', inlay:'#7d788e' }
];
export const DEPTH = 30;
export const LEGACY_DEPTH = 8;
export const BOSS_FLOORS = {5:'bellkeeper',10:'floodmother',15:'glassbishop',20:'cinderstag',25:'palejudge',30:'warden'};
export const GUARDIAN_ARMS = {5:"axe",10:"rapier",15:"crossbow",20:"sickle",25:"halberd"};
export const SHRINE_FLOORS = [2,4,7,9,12,14,17,19,22,24,27,29];
export function themeAt(depth, limit = DEPTH) {
  return THEMES[Math.floor((depth-1)/(limit===LEGACY_DEPTH?2:5))];
}
