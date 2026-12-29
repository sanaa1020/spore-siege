# Three Strikes: Spore Siege

## Concept

Pip, a tiny gardener with a straw hat, goggles and a seed blaster, defends a walled garden against waves of angry mushrooms for three minutes. The twist: Pip's seeds ricochet off walls and tree stumps, and every bounce makes them hit harder, for enemies and for Pip. Level up to pick cursed cards: each one has a green benefit and a red curse.

Bullet colours: white (bounce 0, 1x damage, harmless to Pip), yellow (2x, 5 damage to Pip), orange (3x, 10 damage), red (5x, 20 damage). A bullet is removed on the hit after its third bounce, or after 6 seconds.

Built with HTML5 Canvas and vanilla JavaScript ES modules. No build step, no dependencies, no external assets.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Mouse | Aim (Pip fires automatically) |
| Space | Dash (brief invulnerability, 2s cooldown, absorbs bullets) |
| P / Esc | Pause |
| R | Restart |
| 1-3 or click | Pick a card on level up |

Dash through 10 bullets to charge a screen shockwave. Shellcaps (after 60 seconds) deflect fresh bullets, so bounce a shot first.

## Run locally

ES modules need a web server (opening `index.html` from `file://` is blocked by browsers).

```sh
cd <project folder>
python3 -m http.server 8000
# or: npx serve .
```

Then open http://localhost:8000/ and click "Click to play". Stop the server with Ctrl+C.

## Links

- itch.io page: https://sanaa1020.itch.io/spore-siege
- GitHub repository: https://github.com/sanaa1020/spore-siege.git


## Project layout

`src/config.js` holds all balance numbers. Modules: `player`, `bullets`, `enemies`, `upgrades`, `collision`, `ui`, plus `arena`, `effects`, `audio`, `input`, `storage` and `main`. Design documents are in `docs/`.
