# Vaultlight

An original, single-player real-time 3D roguelike. Explore 30 floors, defeat six guardians, recover the Vaultlight, and climb back to the surface. Enemies and loot vary by seed. An expedition has one life. Saving pauses the current expedition, and death closes it.

## Play and publish

[Play Vaultlight on GitHub Pages](https://xander444.github.io/Vaultlight/).

Choose **Easy**, **Medium**, or **Hard** when starting an expedition. Easy uses the former Medium rules. Medium uses the former Hard rules, with less starting food, fewer drops, less recovery from leveling, and more frequent enemy attacks. Hard doubles damage from enemy attacks after armor and other reductions, and enemies move 25% faster than on Medium. Expeditions started before version 2.2 use their original difficulty rules and are marked Legacy.

Medium adds three regular enemies per floor, and Hard adds six. Extra enemies spawn across separate rooms, away from the arrival room and guardian arena. Floors already visited keep their original encounters.

Runs open fullscreen where the browser allows it. The fullscreen button can switch between native fullscreen and a play screen that fills the tab.

Vaultlight runs in a modern browser with WebGL 2 and hardware acceleration. To play from this checkout, run `python3 -m http.server 8080 --directory dist` in the repository root and open `http://localhost:8080`. Progress stays in the browser.

For a website, upload the **contents of dist/** to the document root of any static host. Keep the directories intact and serve `.mjs` files as JavaScript. This edition needs no build command, sign-in, server code, third-party CDN, or API key.

The complete editable web source lives in **dist/**.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Move | WASD or arrow keys |
| Attack | Space or left click. Hold to keep attacking. |
| Dash | Shift or right click. Two charges refill in sequence. |
| Dash strike | Attack during a dash with a sword equipped |
| Weapon ability | Hold F to charge, then release |
| Interact with chests, stairs, and altars | E |
| Search for traps | Q |
| Open pack | I |
| Open map | M |
| Use a quick slot | 1 through 4 |
| Pause | Esc |

The Watchman Blade and Gatebreaker chain three attacks when you tap or hold Attack. The third swing hits harder and staggers lighter foes. Every weapon has a different 3D model and a special move. A chest on the first floor guarantees a second weapon.

Sword and other melee effects follow the same direction as their hit areas. Humanoids have articulated walks, mites step with eight legs, leeches ripple as they crawl, and airborne enemies flap, drift, or bank. The Cairn Merchant gestures as you approach. Weapons have their own 3D geometry, sit in the hand by the grip, and face the direction of their attacks. Arrows, needles, stones, and discs use physical models in flight.

| Weapon | Ability |
| --- | --- |
| Watchman Blade | Ember Sweep |
| Gatebreaker | Gravesplitter |
| Bellwarden Mace | Bell Toll |
| Yew Recurve | Split Volley |
| Broadhead Bundle | Pinning Shot |
| Grave Knife | Slip Cut |
| Barbed Needles | Venom Fan |
| Razor Discs | Returning Disc |
| Ash Pike | Pike Rush |
| Headsman Axe | Red Harvest leaves a damage-over-time wound |
| Ivory Rapier | Silver Feint slips through strikes and rewards backstabs |
| Ironwind Crossbow | Thunderhead launches an explosive broadhead |
| Pale Sickle | Hook and Reap pulls and slows enemies |
| Sunken Halberd | Bulwark pushes enemies back and briefly reduces incoming damage |
| Ashcord Sling | Stoneburst fires a fan of piercing stones |

Touch players have a movement pad and action controls on the dungeon screen. The compendium explains all 89 items. Opening a menu pauses the expedition. Difficulty, seed, sound, and aim assist are in Settings.

## Combat in v1.4

Enemy windups show the shape of the incoming attack on the floor. Step out of the marked cone or lane, or time your dash around the moment it strikes. The Hollow Warden gains a second, staggered projectile volley when enraged. On Medium and Hard, guardians enrage sooner, the invulnerable portion of each dash is shorter, and leveling up restores less vitality.

Weapon hits show damage numbers. Dashes, spell impacts, and enemy defeats have distinct effects. The game follows your browser's reduced-motion preference.

## Guardians and trading

A guardian seals the stairs on floors 5, 10, 15, 20, and 25. Defeating each guardian unlocks the next floor and leaves an upgraded weapon and supplies. All guardians have 25% more vitality in version 2.7. The change also applies to living guardians in existing expeditions and preserves their remaining vitality percentage.

The Hollow Warden on floor 30 has 704 vitality, enrages earlier than the other guardians, and can rupture the floor where you stand. The Warden calls a Bell Husk and a Censer Wisp at 65% vitality, then a Chapel Sentry, a Marrow Leech, and a Shroud Stalker at 30%. Violet rifts warn where each wave will appear. Surviving reinforcements can pursue you after you take the Vaultlight. In-progress saves from versions 1.3 and 1.4 retain their original eight-floor route.

The Cairn Merchant appears on three seed-specific floors in every new expedition. Buy limited stock and sell unequipped items or entire stacks. Purchases, sales, and the merchant's remaining gold persist when you return.

Healing draughts and gold are rare. Hard has a slightly higher chance to find a Rose Remedy in random drops and chests. Supply altars always offer Saltbread, and some carry one healing draught. The Cairn Merchant sometimes stocks a draught. Defeated guardians pay a small bounty and leave gear and food.

Two seed-specific chests contain a Leather Satchel and an Expedition Rucksack. Picking them up adds four and eight slots respectively, even with a full pack. Both upgrades together raise the pack from 24 to 36 slots until the end of the expedition. Existing saves retain their gold, items, and generated stock. Chest upgrades appear on their assigned floors when you visit.

## Relics and the ascent

Regular relic shrines appear on floors 2, 4, 7, 9, 12, 14, 17, 19, 22, 24, 27, and 29. The first five guardians also unlock a shrine. Each offers three of the 20 run-wide upgrades. Relics persist when you save and continue. The HUD and pause menu show the relics you have bound during that expedition.

| Relic | Effect |
| --- | --- |
| Cinder Wake | Ember Sweep leaves a burning arc for three seconds. |
| Second Cut | Returning Disc splits into two weaker discs when space allows. |
| Last Inch | Dodging a strike empowers your next weapon attack by 45% for four seconds. |
| Waystone | Reveal stairs, supply altars, and opened passages on the map. |
| Bitter Salt | Break the first triggered trap on each floor without harm. |
| Grave Tithe | Recover seven satiety for every four kills after taking this relic. |

After defeating the Hollow Warden, interact with the Vaultlight to secure it in a dedicated quest slot. The lantern is visible on your character and draws all living enemies on your floor, even through walls and from distant rooms. Carry it to the surface to win. Checkpoint lifts shorten the climb, and the map highlights new passages in green and sealed gates in red. Carrying the lantern drains food faster and waiting draws additional pursuers. Most magical rings also increase food consumption.

### Design references

- Rogue's original guide treats food, unidentified magic, and the return trip as part of surviving a run. [A Guide to the Dungeons of Doom](https://github.com/kngwyu/rogue5.4.4/blob/master/rogue.doc.in)
- Brogue makes food finite and uses its placement to keep successful runs possible while rewarding efficient routing. [Brogue fundamentals](https://brogue.wiki/wiki/Brogue_fundamentals)
- NetHack turns the recovered amulet into a further objective before victory. Vaultlight uses that idea to make the return trip feel like a new leg of the run. [NetHack Guidebook](https://www.nethack.org/v367/Guidebook.html)

## Credits

Vaultlight's dungeon, characters, and writing are original. The title illustration and item photos use AI-generated artwork. Vaultlight was inspired by the dungeon-crawling mechanics of early roguelikes. The renderer uses Three.js 0.180.0 under the MIT license. See `dist/vendor/THREE-LICENSE.txt`.

Cinzel and Instrument Sans are bundled under the SIL Open Font License. [Cinzel license](dist/fonts/cinzel-OFL.txt) · [Instrument Sans license](dist/fonts/instrument-sans-OFL.txt)
