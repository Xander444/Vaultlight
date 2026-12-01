# Vaultlight

An original, single-player real-time 3D roguelike. Explore eight floors, defeat the Hollow Warden, recover the Vaultlight, and climb back to the surface. Enemies and loot vary by seed. An expedition has one life. Saving pauses the current expedition, and death closes it.

## Play and publish

[Play Vaultlight on GitHub Pages](https://xander444.github.io/Vaultlight/).

Choose **Easy**, **Medium**, or **Hard** when starting an expedition. Easy gives extra healing and lowers enemy damage. Medium raises hunger and slows recovery. Hard also starts with less food, reduces drops and recovery from leveling, and makes foes attack more often. Runs open fullscreen where the browser allows it. The fullscreen button can switch between native fullscreen and a play screen that fills the tab.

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

Touch players have a movement pad and action controls on the dungeon screen. The compendium explains all 81 items. Opening a menu pauses the expedition. Difficulty, seed, sound, and aim assist are in Settings.

## Combat in v1.4

Enemy windups show the shape of the incoming attack on the floor. Step out of the marked cone or lane, or time your dash around the moment it strikes. On Medium and Hard, the Hollow Warden gains a second, staggered projectile volley when enraged. Hard shortens the invulnerable portion of each dash and lowers the amount healed when you level up.

Weapon hits show damage numbers. Dashes, spell impacts, and enemy defeats have distinct effects. The game follows your browser's reduced-motion preference.

## Relics and the ascent

Shrines near the arrival stairs on floors 2, 4, and 6 offer three relics. Choose one at each shrine. A relic stays with you for that expedition, including when you save and continue.

| Relic | Effect |
| --- | --- |
| Cinder Wake | Ember Sweep leaves a burning arc for three seconds. |
| Second Cut | Returning Disc splits into two weaker discs when space allows. |
| Last Inch | Dodging a strike empowers your next weapon attack by 45% for four seconds. |
| Waystone | Reveal stairs, supply altars, and opened passages on the map. |
| Bitter Salt | Break the first triggered trap on each floor without harm. |
| Grave Tithe | Recover seven satiety for every four kills after taking this relic. |

After recovering the Vaultlight, gates may close and new passages open. The map highlights discovered new passages in green and old gates in red. On Medium and Hard, carrying the lantern drains food faster and waiting draws pursuers. Most magical rings also increase food consumption in those modes.

### Design references

- Rogue's original guide treats food, unidentified magic, and the return trip as part of surviving a run. [A Guide to the Dungeons of Doom](https://github.com/kngwyu/rogue5.4.4/blob/master/rogue.doc.in)
- Brogue makes food finite and uses its placement to keep successful runs possible while rewarding efficient routing. [Brogue fundamentals](https://brogue.wiki/wiki/Brogue_fundamentals)
- NetHack turns the recovered amulet into a further objective before victory. Vaultlight uses that idea to make the return trip feel like a new leg of the run. [NetHack Guidebook](https://www.nethack.org/v367/Guidebook.html)

## Credits

Vaultlight's dungeon, characters, and writing are original. The title illustration and item photos use AI-generated artwork. Vaultlight was inspired by the dungeon-crawling mechanics of early roguelikes. The renderer uses Three.js 0.180.0 under the MIT license. See `dist/vendor/THREE-LICENSE.txt`.
