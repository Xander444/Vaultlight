# Vaultlight

An original, single-player real-time 3D roguelike. Explore eight floors, defeat the Hollow Warden, recover the Vaultlight, and climb back to the surface. Enemies and loot vary by seed. An expedition has one life. Saving pauses the current expedition, and death closes it.

## Play and publish

Choose **Easy**, **Medium**, or **Hard** when starting an expedition. Easy gives extra healing and lowers enemy damage. Hard gives less healing, raises enemy damage and hunger, and makes foes recover faster between attacks. Runs open fullscreen where the browser allows it. The fullscreen button can switch between native fullscreen and a play screen that fills the tab.

Open **Vaultlight.html** in a modern WebGL 2 browser to play the offline edition included in the release ZIP. Hardware acceleration should be enabled. The offline edition stores progress in that browser where local file storage is available.

For a website, upload the **contents of dist/** to the document root of any static host. Keep the directories intact and serve `.mjs` files as JavaScript. This edition needs no build command, sign-in, server code, third-party CDN, or API key. To test the hosted edition locally, run `python3 -m http.server 8080 --directory dist` from the release directory and open `http://localhost:8080`.

The complete editable web source lives in **dist/**. The offline edition is a bundled copy of the same release.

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

## Credits

Vaultlight's dungeon, characters, and writing are original. The title illustration and item photos use AI-generated artwork. Vaultlight was inspired by the dungeon-crawling mechanics of early roguelikes. The renderer uses Three.js 0.180.0 under the MIT license. See `dist/vendor/THREE-LICENSE.txt`.
