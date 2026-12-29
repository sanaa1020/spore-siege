# Design: Three Strikes: Spore Siege

All project documents live under `docs/`.

## Overview

A single-page static game. `index.html` holds one 960x540 canvas, an HTML overlay for the "Click to play" gate, a mute button and a fullscreen button, and loads `src/main.js` as an ES module. The game is a fixed state machine (`start`, `playing`, `paused`, `levelup`, `gameover`, `victory`) driven by one `requestAnimationFrame` loop with delta time. Logic modules are plain data and functions with no DOM access (they take a `state` object), so Node can import and check them. Rendering lives in per-module `draw*` functions called from `main.js`, and DOM work is limited to `main.js`, `ui.js`, `input.js`, `audio.js`, `storage.js`.

**Technology stack (locked):** HTML5 Canvas 2D, vanilla JavaScript ES modules (no TypeScript, no framework, no bundler, no npm dependencies), Web Audio API, `localStorage`, Fullscreen API. Node 18+ is used only for the zip script and verification checks (uses only built-in `node:fs`, `node:zlib`, `node:path`).

## File layout

```
index.html
style.css
src/
  config.js      all balance numbers and colours
  main.js        bootstrap, loop, state machine, canvas scaling, wiring
  input.js       keyboard/mouse state, preventDefault, canvas coordinate mapping
  arena.js       walls, stump layout, background drawing
  player.js      Pip: movement, dash, HP, invulnerability, firing, stats, drawing
  bullets.js     bullet creation, swept stepping, bounce, expiry, cap, drawing
  collision.js   pure geometry: circle/circle, swept circle vs circle/walls, reflection
  enemies.js     enemy types, AI, shell logic, spawner (warnings, difficulty), drawing
  upgrades.js    card definitions, random offer, apply functions, XP/levels, gems
  effects.js     particles, screen shake, hit flash, floating hint text
  ui.js          HUD, start/pause/levelup/gameover/victory screens, buttons hit-testing
  audio.js       Web Audio synth effects, mute
  storage.js     best score load/save in try/catch
scripts/build-zip.mjs
README.md
docs/ requirements.md design.md tasks.md
```

The zip contains: `index.html`, `style.css`, `src/*.js`. Nothing else (README optional is excluded to keep "only game files").

## Core decisions

**Coordinates and scaling.** Logical size 960x540. The canvas element keeps that internal size; CSS sizes it with `width: min(100vw, 100vh*16/9)`-style fitting via a `resize()` function in `main.js` that sets `style.width/height` from `window.innerWidth/innerHeight` (or the fullscreen element size). Mouse position is mapped with `(clientX - rect.left) * 960 / rect.width`. Pixel ratio is not scaled (keeps it simple; image smoothing stays on).

**Loop.** `dt = min((now - last)/1000, 0.05)`. Update order: input, player, spawner, enemies, bullets, collisions, gems, effects. No fixed-step accumulator: the bullet module internally substeps for correctness. While in non-`playing` states only the effects needed for menus run.

**Arena.** Playable rect is `x in [W_T, 960-W_T]`, `y in [W_T, 540-W_T]` where wall thickness `W_T = 24`. Stumps are static circles listed in `config.stumps` (6 stumps, radius 22-26, symmetric layout, clear of Pip's spawn at centre). Walls are handled analytically as the inner rect edges, not as obstacles, so there is nothing to tunnel through for walls except via the substep rule. Stumps block bullets only; Pip and enemies also collide with stumps (circle push-out) so they read as solid. Enemies may overlap each other.

**Bullet movement and anti-tunnelling (key decision).** Alternatives: (a) swept continuous collision per bullet against each obstacle, (b) fixed small substeps. Choice: combined. Each frame the bullet's travel `dist = speed*dt` is split into `n = ceil(dist / config.bullet.maxStep)` substeps (maxStep = 6px, less than the smallest bullet radius x 2 and much less than stump radius), and each substep calls `collision.stepBullet`. In addition, on every substep the position is clamped back inside the arena rect after reflection, and a hit stump pushes the bullet out to `stump.r + bullet.r + epsilon` along the normal. Pure swept tests would be exact but need a quadratic solver and multi-hit ordering; substeps with bounded `maxStep` are simple and provably safe since `maxStep < min(stump.r, wallThickness)`. A hard cap of `config.bullet.maxSubsteps = 64` per frame per bullet protects the frame time (at max speed 900*1.25*... px/s, dt 0.05 gives ~60px so 10 substeps).
- Wall hit: reflect the velocity component normal to the wall, set position to the boundary, bounce += 1.
- Stump hit: normal `n = normalize(pos - stumpCenter)`, `v' = v - 2(v.n)n`, push out, bounce += 1.
- If bounce is already 3 when a hit occurs, the bullet is flagged `dead` instead of reflecting.
- Only one bounce is counted per substep (a corner double hit reflects both axes but counts once).
- Lifetime: `age += dt`; dead when `age >= 6`.

**Bounce table** lives in `config.bounce[0..3]` as `{color, dmgMult, pipDamage}`. Pip damage is `pipDamage * player.bulletDamageTakenMult` (Split on Bounce curse). Enemy damage is `baseDamage * dmgMult * player.damageMult`.

**Bullet vs Pip.** Only bullets with `bounce >= 1` and `age >= config.bullet.selfSafeTime (0.05s)` can hit Pip; circle overlap with Pip's hit radius. If Pip is dashing, the bullet is absorbed instead (`absorbCount++`, remove, small particle). If Pip is in hit-invulnerability, the bullet passes through without removal (so brief invulnerability is meaningful); decision: pass through. If absorbCount reaches `config.shockwave.absorbsNeeded` (10) it triggers `shockwave` (expanding ring, radius to 420px over 0.5s, damage 25 to enemies inside, knockback) and resets the charge. Shockwave is processed in `main.js` via `enemies.applyShockwave`.

**Shellcap.** Shell arc: Shellcap has `facing` toward Pip and a shell arc of `config.shellcap.shellArc` (~200 degrees centered on facing, drawn as a visible grey-brown shell plate). Decision: any bullet with bounce 0 that overlaps a Shellcap is deflected regardless of angle (simpler, readable, and the spec says "deflects fresh bullets"): reflect velocity along normal `(bullet - enemy)`, `bounce = 1`, push out, no damage, spark particle and "clink" sound. A bullet with bounce >= 1 damages normally and is removed. A deflected bullet is given `ignoreEnemyId = id` for 0.15s so it cannot re-hit the same Shellcap immediately.

**Enemies.** Types in `config.enemies`: Sproutling (purple), Puffball (teal), Boulder Cap (brown), Shellcap (teal-brown cap with grey shell). Stats in config: hp, speed, radius, contactDamage, xp, color. AI is straight-line chase toward Pip with a small separation push from neighbours (O(n^2) is acceptable under 120 enemies; separation is computed only against neighbours within 30px using a coarse grid of cell size 48 built each frame). Contact damage to Pip uses Pip's hit invulnerability. Max enemies alive `config.spawn.maxAlive = 120`.

**Spawner.** `enemies.js` exports `createSpawner()`, `updateSpawner(state, dt)`. Each spawn picks an edge point on the playfield border (random side, random position, inset 20px), creates a warning `{x,y,type,t}` lasting `config.spawn.warnTime (1.0s)`; when `t` expires the enemy appears. Spawn interval `= max(minInterval, startInterval - rampPerSecond * time)`, and group size grows with time. Type weights are a function of time: Sproutling always; Puffball from 20s; Boulder Cap from 45s; Shellcap from `config.shellcap.startTime = 60`. Enemy hp is scaled by `1 + hpRampPerMin * minutes`. At exactly the first Shellcap warning time the hint "Shellcaps! Their shells deflect fresh bullets. Bank a shot first." is shown for 5s via `effects.showHint`, once per run (flag `state.shellHintShown`). Spawn function takes `rng` as a parameter so Node checks can seed it.

**Player.** Stats object holds all modifiable values: `moveSpeed, maxHp, fireInterval, bulletSpeed, bulletRadius, damageMult, bulletDamageTakenMult, dashCooldown, pickupRadius, tripleShot, splitOnBounce`. Upgrades mutate this object (`player.stats`). Firing: timer, aim angle from player to mouse, spawn bullet at muzzle (radius 14 ahead). Triple Shot fires three bullets at angles -spread, 0, +spread (spread 12 degrees). Dash: on Space when `dashCd <= 0`, direction = current move input or the aim direction if none; dash lasts `dashTime = 0.18s` at `dashSpeed = 640`, invulnerable for `dashInvuln = 0.35s`, cooldown `dashCooldown = 2.0`. Absorption only happens while dashing (`dashTimer > 0`), not during the invulnerability tail. Post-hit invulnerability `hitInvuln = 0.8s` with blinking.

**Bullet cap.** `bullets.spawn(state, spec)` refuses when `state.bullets.length >= 150` (fire silently skips; split children are skipped). Cap is enforced only in this one function, which owns the invariant.

**Split on Bounce.** On the first bounce of a bullet with `canSplit` and not yet `hasSplit`, one additional bullet is spawned at the same position with velocity rotated by +25 degrees, and the original rotated by -25 degrees; both have `hasSplit = true` and share bounce count. Spawn goes through the cap check.

**XP and gems.** Enemy death creates a gem `{x, y, value}`. Gems are attracted to Pip inside `pickupRadius` (base 70px, speed 360) and collected on touch (radius 16). Levels: `xpToNext(level) = round(base * growth^(level-1))` with base 5 and growth 1.35 (config). Gem cap 300; extra gems merge value into the nearest gem (invariant owned by `upgrades.spawnGem`).

**Upgrade cards.** `upgrades.js` has `CARDS`: array of `{id, name, benefitText, curseText, apply(stats)}`, with numbers read from `config.cards`:
- Triple Shot: `tripleShot = true`; curse `bulletRadius *= 1.4`. A second take adds nothing more to the volley but the curse still applies (stack). Stated in the card text as "Fires 3 seeds".
- Rapid Fire: `fireInterval *= 1/1.35`; curse `bulletSpeed *= 1.25`.
- Heavy Seeds: `damageMult *= 1.5`; curse `maxHp -= 20` (min 20), `hp = min(hp, maxHp)`.
- Split on Bounce: `splitOnBounce = true`; curse `bulletDamageTakenMult *= 1.25`.
- Gem Magnet: `pickupRadius *= 1.75`; curse `dashCooldown += 0.5`.
- Swift Boots: `moveSpeed *= 1.2`; curse `fireInterval /= 0.85`.
`offerCards(rng)` returns 3 distinct cards from the 6 via a partial Fisher-Yates shuffle. Card text is built from config values so UI text and numbers stay consistent. Card selection by click or keys 1-3.

**Collision module (`collision.js`, pure).** Exports `circleHit(a,b)`, `reflect(vx,vy,nx,ny)`, `stepBullet(b, dt, arena, stumps)` (one substep: move, check walls and stumps, return `{bounced, dead}`), `pushOutOfCircle(entity, circle)`, `clampToRect`. `bullets.update` loops substeps; `main.js` orchestrates bullet-vs-enemy, bullet-vs-Pip, enemy-vs-Pip and Pip-vs-gems tests calling these helpers (these cross-entity checks live in `collision.js` as `resolveBulletsVsEnemies(state)`, `resolveBulletsVsPlayer(state)`, `resolveEnemyContact(state)` so main stays thin).

**Effects.** `effects.js`: particles pool capped at 400 (`config.fx.maxParticles`), screen shake `shake(mag, dur)` decays linearly and offsets the canvas translate, hit flash is a full-screen red overlay alpha 0.3 fading in 0.15s on Pip hit plus a white tint on enemies for 0.08s after being hit.

**Audio.** `audio.js` creates `AudioContext` lazily on the first click/key via `audio.unlock()`; wrapped in try/catch, becomes a no-op if unsupported. Effects: shoot (short square blip), bounce (triangle ping with pitch by bounce count), enemy hit, enemy die (noise burst), Pip hurt (low saw), dash (sweep), absorb (high blip), shockwave (noise sweep), level up (arpeggio), pick card, win and lose jingles. Each effect is a function creating oscillators/gain envelopes. Rate limit: a per-sound minimum gap (`config.audio.minGap`) so 150 bullets do not spam. Mute button toggles a master gain (0/1) and persists nothing.

**UI.** `ui.js` draws everything on canvas (HUD, screens, card layout, buttons) so scaling is uniform; the mute and fullscreen buttons are HTML buttons in `index.html` positioned over the canvas corner (so they work in the iframe and fullscreen target is the wrapper `#game-wrap`). HUD: top-left HP bar and numbers, below it XP bar with level; top-centre timer (mm:ss, counting up to 5:00); top-right kills; bottom-left dash icon with cooldown fill; bottom-centre shockwave charge pips (10). Screens show stats and best score. Start screen lists controls and the bounce colour legend.

**Storage.** `storage.js` `loadBest()` and `saveBest(rec)` wrap `localStorage` in try/catch and return defaults/false on failure. Key `spore-siege-best-v1`. Record `{time, kills, won}`. Better when won beats not won; then longer time; then kills. JSON parse failures and wrong shapes fall back to the default.

**Itch.io and focus.** `index.html` has `<div id="game-wrap">` with canvas `tabindex="0"` and a "Click to play" overlay; clicking it hides the overlay, calls `canvas.focus()`, unlocks audio, and starts the run. `input.js` calls `preventDefault()` for arrows, Space, `P`, Esc handled in keydown on `window` when the game is active. Fullscreen button calls `wrap.requestFullscreen()` (or `webkitRequestFullscreen`) in try/catch, and `fullscreenchange` triggers `resize()`. CSS: `html,body{margin:0;overflow:hidden;background:#1d3b24}`. All asset paths relative (`./src/main.js`, `./style.css`); filenames are lowercase.

**Zip script.** `scripts/build-zip.mjs` writes a zip with a hand-written writer: for each file in an explicit whitelist (`index.html`, `style.css`, and every `src/*.js` discovered by `readdirSync`), compute CRC32 (table-based), deflate with `zlib.deflateRawSync`, write local header, data, central directory, EOCD. Paths use forward slashes. `dist/` is created with `mkdirSync({recursive:true})` and the zip overwritten. Exits non-zero with a message if a whitelisted file is missing. Exports `buildZip(rootDir, outFile)` for Node checks, and runs when invoked directly. Chosen over shelling out to `zip` for portability (no dependency on the CLI).

## config.js (all balance numbers)

`config.js` exports a single frozen-ish object tree with at least: `canvas {w:960,h:540}`, `arena {wall:24, stumps:[{x,y,r}...]}`, `player {hp:100, speed:210, radius:12, hitInvuln:0.8, dash {time:0.18, speed:640, invuln:0.35, cooldown:2.0}, fireInterval:0.45, bulletDamage:10, tripleSpread:12deg}`, `bullet {speed:420, radius:5, life:6, maxBounces:3, maxLive:150, maxStep:6, maxSubsubsteps:64, selfSafeTime:0.05, trailLen:8}`, `bounce [ {color:'#fff',dmgMult:1,pipDamage:0}, {'#ffe14a',2,5}, {'#ff9a2e',3,10}, {'#ff3b30',5,20} ]`, `shockwave {absorbsNeeded:10, radius:420, time:0.5, damage:25, knockback:260}`, `enemies {sproutling{hp:20,speed:70,r:13,dmg:8,xp:1}, puffball{hp:8,speed:140,r:10,dmg:5,xp:1}, boulder{hp:90,speed:38,r:22,dmg:15,xp:4}, shellcap{hp:35,speed:60,r:16,dmg:10,xp:3}}`, `shellcap {startTime:60, hintTime:5, deflectCooldown:0.15}`, `spawn {warnTime:1.0, startInterval:1.6, minInterval:0.35, ramp:0.005, maxAlive:120, groupGrowthPerMin:1, hpRampPerMin:0.25, unlock {puffball:20, boulder:45, shellcap:60}}`, `xp {base:5, growth:1.35, gemMax:300, pickupRadius:70, magnetSpeed:360, collectRadius:16}`, `cards {tripleExtraBullets:2, tripleBulletScale:1.4, rapidFireRate:1.35, rapidBulletSpeed:1.25, heavyDamage:1.5, heavyMaxHp:-20, splitAngle:25deg, splitDamageTaken:1.25, magnetRadius:1.75, magnetDashCd:0.5, bootsSpeed:1.2, bootsFireRate:0.85}`, `game {winTime:300}`, `fx {maxParticles:400, shake..., flash...}`, `audio {master:0.5, minGap:0.04}`. Final values may be tuned during implementation, but only in this file. Colours (`palette`) also live here. Rule: no other file contains gameplay tuning literals; geometry for drawing may use local literals.

## Error handling and validation

- **localStorage read/write**: failure (disabled, quota, JSON error) is recoverable; `loadBest` returns the default `{time:0,kills:0,won:false}`, `saveBest` returns `false`. Never throws, no log (`console.warn` once at most).
- **AudioContext**: missing or `resume()` rejection is recoverable; audio becomes a no-op; one `console.warn`. The caller sees nothing.
- **Fullscreen**: `requestFullscreen` rejection or absence is recoverable; caught, ignored, the button gets `disabled` if the API is missing.
- **Zip script**: missing whitelisted file or write failure is fatal; prints `error:` message to stderr and exits code 1. Success prints path and file list.
- **Bullet cap reached**: not an error; spawn returns `false`, no log.
- **Frame hiccups**: `dt` clamped to 0.05; tab-hidden `visibilitychange` auto-pauses.
- **Unexpected exception in the frame**: `main.js` wraps the loop body in try/catch, logs `console.error` once per distinct message, and keeps the loop alive (game state may be degraded but the page does not freeze).
- **Input validation (external inputs)**: keyboard events are matched against a fixed key map (`event.code`), unknown keys ignored; mouse coordinates are numbers clamped to [0,960]x[0,540], NaN falls back to the last value; rng/time parameters in pure functions are required numbers and the functions assume validity (internal API, not a trust boundary). The stored best-score JSON is validated for numeric `time`, `kills` and boolean `won`, otherwise discarded.

## Invariants and ownership

- Live bullets <= 150: owned by `bullets.spawn`.
- Bounce count in [0,3]; bullet removal on the hit after bounce 3: owned by `collision.stepBullet`.
- Bullets stay inside the arena: owned by `collision.stepBullet` (position clamp after each substep).
- Pip HP in [0,maxHp] and invulnerability rules: owned by `player.damage()`; all damage goes through it.
- Absorb counter reset on shockwave: owned by `player.addAbsorb()`.
- Particle and gem caps: owned by `effects.spawnParticle` and `upgrades.spawnGem`.
- Exactly one state at a time and pause freezing sim time: owned by `main.js` (`setState`).

## Edge cases

- Bullet spawned inside or next to a stump (Pip hugging it): muzzle point is pushed out; if still inside, the bullet's first substep pushes it out and counts as bounce 1.
- Corner hits (two walls in one substep): one bounce counted, both components reflected.
- Bullet hits an enemy and a stump in the same substep: stump resolves first (movement), then enemy overlap is checked on the new position.
- Multiple level-ups from one gem batch: queue `pendingLevels`, show cards one at a time.
- Max HP curse when `hp > maxHp`: clamp `hp`.
- Heavy Seeds taken at low maxHp: floor of 20.
- Pause or card screen during dash: all timers freeze, because no sim update runs.
- R during card screen restarts cleanly; win and death on the same frame: death wins only if HP is 0 before the timer check (order: damage first, then win check, so death takes priority).
- Window blurs while a key is down: keys cleared on `blur`.
- Shellcap deflecting a bullet at bounce 3 is not applicable (deflect is only for bounce 0).
- Dash into a wall: Pip is clamped to the arena and stumps; dash ends early on contact.
- Spawn warning location within 60px of Pip: re-roll up to 5 times, then accept.

## Testability

Unit-checkable in Node without DOM (via throwaway scripts, not committed as a suite): `collision.js` (reflection, wall/stump hits, bounce cap, tunnelling with speed 3000 px/s), `bullets.js` update/spawn cap, `upgrades.js` card effects and `offerCards` distinctness, `enemies.js` spawner schedule with seeded rng (no Shellcap before 60s, rising rate), `storage.js` with a throwing `localStorage` stub, `scripts/build-zip.mjs` (parse the zip central directory, assert entries). DOM modules (`main`, `ui`, `input`, `audio`, drawing functions) are checked manually in a browser via a briefly run static server (`python3 -m http.server` or `node` one-liner, killed afterwards). To keep logic modules importable in Node, drawing functions take a `ctx` argument and never touch `document` or `window` at import time.

## Responses to review findings

Not applicable (first version).
