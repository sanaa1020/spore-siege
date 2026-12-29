# Requirements: Three Strikes: Spore Siege

All project documents live under `docs/`.

## Summary

A browser-based 2D survival shooter inspired by Vampire Survivors. Pip, a tiny gardener (straw hat, goggles, seed blaster), survives 5 minutes against waves of angry mushrooms in a walled garden. Twist: Pip's bullets ricochet and can hurt Pip. The game is HTML5 Canvas plus vanilla JavaScript ES modules, needs no build step, and must run as a static game inside an itch.io iframe. All art, names and sounds are original (drawn in code, synthesized with Web Audio).


- A. "Tree stumps" are static round obstacles placed inside the arena at fixed positions. Walls are the arena border.
- B. "Bounce count" is the number of ricochets a bullet has had. A bullet at bounce 3 is removed on its next wall/stump hit (no 4th bounce).
- C. Bullets only collide with Pip when bounce >= 1. Bounce 0 bullets pass through Pip.
- D. "Best score" is the longest survival time, tie-broken by kills. Stored as one record.
- E. Damage multipliers apply to a base bullet damage; Heavy Seeds scales the base.
- F. "Fire rate -15%" means 15% fewer shots per second (interval x 1/0.85). "Bigger bullets" means radius x1.4.
- G. Card curses and benefits stack multiplicatively or additively per card taken; the same card may be offered again and stacks.
- H. Pip gets 0.5s of the dash as invulnerable window (dash duration 0.18s plus a short tail), not 2s. The 2s is the cooldown.
- I. Shockwave triggers automatically when the 10th absorb is reached. It damages and knocks back enemies and clears enemy-side nothing else.
- J. Level-up pausing: if multiple levels are gained at once, cards are offered one level at a time.
- K. Gems are dropped by all enemies. Shellcap hint is shown once per run.

## Functional Requirements

### Tech and display
- F1. Single `<canvas>` of 960x540 logical size, CSS-scaled to fit the window while preserving 16:9.
- F2. 60 FPS target via `requestAnimationFrame`; all movement and timers use delta time (clamped, e.g. max 50ms).
- F3. ES modules loaded by `index.html` with relative paths; no build step, no external dependencies.

### Controls
- F4. WASD and arrow keys move Pip (normalized diagonals).
- F5. Mouse aims; Pip fires automatically toward the cursor.
- F6. Space dashes: short invulnerability, 2s cooldown.
- F7. P or Esc toggles pause. R restarts the run (from playing, paused, game over, victory).

### Bullets
- F8. Bullets bounce off arena walls and tree stumps, maximum 3 bounces, and are removed on the next hit after the third bounce.
- F9. Bullets expire 6 seconds after firing.
- F10. Per-bounce table:

| Bounce | Colour | Damage to enemies | Damage to Pip |
|---|---|---|---|
| 0 | white | 1x | none (cannot hurt Pip) |
| 1 | yellow | 2x | 5 |
| 2 | orange | 3x | 10 |
| 3 | red | 5x | 20 |

- F11. Pip has 100 HP and brief invulnerability after being hit.
- F12. A bullet is removed when it hits an enemy or Pip.
- F13. Dashing through a bullet absorbs it (removed, no damage to Pip). Each absorb adds 1 charge; at 10 charges a screen shockwave fires and the charge resets.
- F14. Bullets draw short trails.
- F15. Live bullets are capped at 150; further spawns are refused or the oldest is dropped (see design).
- F16. Fast bullets must not tunnel through walls or stumps.

### Enemies
- F17. Sproutling: basic chaser. Puffball: fast and weak. Boulder Cap: slow, high HP. Shellcap: shielded.
- F18. Caps are purple, teal and brown; designs are original mushroom drawings.
- F19. Shellcap has a visible hard shell that deflects fresh (bounce 0) bullets, which counts as a bounce. Only bullets that have bounced can damage it.
- F20. Shellcaps first appear after 60 seconds of run time, with a short on-screen hint.
- F21. Enemies spawn at arena edges with a warning marker shown before they appear.
- F22. Difficulty rises over time (spawn rate, count, and type mix).

### Cursed upgrades
- F23. Enemies drop XP gems; collecting gems gives XP; on level up the game pauses and offers 3 distinct random cards.
- F24. Every card shows a benefit in green and a curse in red:
  - Triple Shot: benefit triple shot / curse bullets 40% bigger.
  - Rapid Fire: benefit / curse bullets move 25% faster.
  - Heavy Seeds: +50% damage / -20 max HP.
  - Split on Bounce: bullet splits in two once / +25% damage taken from bullets.
  - Gem Magnet: larger pickup radius / dash cooldown +0.5s.
  - Swift Boots: +20% move speed / fire rate -15%.
- F25. The spec's "A / B" lines for Triple Shot and Rapid Fire name the card and its curse. Assumption: the benefit is what the card name says (Triple Shot fires 3 bullets per volley; Rapid Fire raises fire rate by a configured percentage), and the curse is the stated text (bullets 40% bigger; bullets move 25% faster, making ricochets harder to control).
- F26. Selecting a card applies it and resumes play. Max HP reduction clamps current HP to at least 1.

### Win, UI and feel
- F27. Surviving 5:00 triggers victory.
- F28. Start screen with instructions and a "Click to play" prompt. HUD shows HP, XP, level, timer, kills, dash cooldown, shockwave charge. Game over and victory screens show stats (time, kills, level, absorbs, best).
- F29. Best score is saved in localStorage; every access wrapped in try/catch; the game works if storage is unavailable.
- F30. Bright garden visual style, particles, screen shake, hit flash.
- F31. Sound effects generated with Web Audio, started only after the first user click; a mute button toggles sound.
- F32. Original art and names only.

### Itch.io deployment
- F33. Runs as a static HTML5 game in an iframe; `index.html` at the zip root; all paths relative and case-exact; no server, backend or CDN.
- F34. Arrow keys and Space do not scroll the page (preventDefault on those keys); "Click to play" focuses the canvas/window.
- F35. Fullscreen button (Fullscreen API, with graceful failure).
- F36. A script creates `dist/spore-siege.zip` containing only game files.

### Code quality and docs
- F37. Separate modules for player, bullets, enemies, upgrades, collision, UI (plus config, audio, main, support modules).
- F38. All balance numbers live in `config.js`.
- F39. README with concept, controls, local run steps, itch.io upload steps (Kind of project: HTML; upload zip; tick "This file will be played in the browser"; viewport 960x540; set to Public), and placeholders for the itch.io and GitHub links.

## Non-Functional Requirements

- N1. Holds about 60 FPS with 150 bullets, ~100 enemies and particles on a typical laptop; particle count capped.
- N2. Zip size well under 1 MB; no binary assets.
- N3. Pure game logic (collision, bounce, spawn math, zip building) is free of DOM access so it can be checked in Node.
- N4. Works in current Chrome, Firefox, Safari and Edge desktop.
- N5. Audio failure (no AudioContext) must never break the game.

## Acceptance Criteria

1. Opening `index.html` through a static server shows the start screen; a click starts the game and no console errors appear.
2. Canvas is 960x540 internally and scales to fit when the window is resized, keeping aspect ratio.
3. WASD and arrows both move Pip; diagonal speed equals straight speed (within 1%).
4. Pip fires automatically toward the cursor without a button press.
5. Space starts a dash with invulnerability; the next dash is refused until 2.0s have elapsed (default config).
6. P and Esc toggle pause; R restarts with HP 100, time 0, kills 0, no enemies or bullets.
7. A bullet hitting a wall or stump reflects (angle of incidence equals reflection) and increments its bounce count to a maximum of 3.
8. A bullet at bounce 3 that hits a wall or stump is removed; a bullet older than 6s is removed.
9. Bullet colour and enemy-damage multiplier are white/1x, yellow/2x, orange/3x, red/5x for bounces 0-3.
10. A bounce-0 bullet overlapping Pip does nothing; bounce 1/2/3 bullets deal 5/10/20 damage and are removed.
11. After Pip is hit, further bullet hits within the invulnerability window deal no damage.
12. A bullet hitting an enemy is removed after dealing damage.
13. A bullet moving at 3000 px/s (test value) never passes through a wall or a stump (node check over many random starts).
14. Dashing through a bullet removes it with no damage; the 10th absorb fires a shockwave and resets the charge to 0.
15. Bullets show a visible trail.
16. Live bullets never exceed 150, including with Triple Shot and Split on Bounce.
17. All four enemy types exist with distinct looks and stats; caps use purple, teal and brown.
18. A bounce-0 bullet hitting a Shellcap shell is deflected, its bounce count increases by 1, and the Shellcap takes no damage. A bullet with bounce >= 1 damages it.
19. No Shellcap spawns before 60s; at 60s a hint is shown for a few seconds, once per run.
20. Each enemy appears at an arena edge after a warning marker is shown there for the configured delay.
21. Spawn rate or enemy mix measurably increases between 0:30 and 4:00 (node check of spawner output).
22. Killing enemies drops gems; collecting gems fills XP; level up pauses the game and shows 3 distinct cards, each with a green benefit line and a red curse line.
23. Each of the six cards applies exactly the stated benefit and curse (node check of stat results).
24. Surviving 300s shows the victory screen; Pip HP 0 shows game over; both show stats and best score.
25. Best score persists across reloads; with `localStorage` throwing, the game still runs.
26. Sound begins only after the first click; the mute button silences and un-silences effects.
27. Particles, screen shake and hit flash are visible on hits and kills.
28. Arrow keys and Space do not scroll the host page; the fullscreen button toggles fullscreen.
29. `node scripts/build-zip.mjs` creates `dist/spore-siege.zip` with `index.html` at its root, only game files, relative case-exact paths and no `docs/`, `scripts/`, `dist/` or hidden files.
30. No file references an `http(s)://` URL for loading resources.
31. `config.js` contains all balance numbers; no other module has gameplay tuning literals.
32. README includes all sections listed in F39.

## Out of Scope

- Automated test suites in the repo (verification uses throwaway Node checks).
- Mobile and touch controls, gamepads.
- Persistent progression, multiple maps, multiple characters, online leaderboards.
- Audio files, image files, external fonts.
- Minification or bundling.
