# EMBERLINE — 6 Units, 5 Maps, One Ridge

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kara93-code/best-turn-based-tactics-game-20261213-1600-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kara93-code/best-turn-based-tactics-game-20261213-1600-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entered in [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on make.fun.

A turn-based tactics game in plain canvas JavaScript. No build step, no
network: open `game/index.html` in a desktop browser, or run `node serve.ts`
and visit http://localhost:8080.

## The loop

**Mark → combine → hold the line.** Six ridge-keepers defend a mountain
ridge against waves of valley raiders across five maps. No unit wins alone:
the Spotter's mark makes every other shot land harder, the Engineer's wire
bunches raiders at the ford for the Mortar's splash, and the Medic keeps
the line standing.

- **6 classes** — Spotter (mark), Rifleman (aimed shot), Mortar (splash,
  needs a mark), Engineer (wire), Medic (heal/revive), Runner (dash).
- **5 maps, 3 waves each** — First Ridge, The Ford, Pine Hollow, Twin
  Bridges, Ember Summit. Every map ends in a held ridge or a broken line.
- **Terrain bends the percentages** — ridge +15% to hit, forest −30% to be
  hit, the river only opens at the ford, cliffs block sight.
- **Damage preview before you commit** — every shot lists its damage, hit
  chance and each named reason; a miss tells you why it missed.
- **Veterans carry over** — survivors gain a star and the squad picks an
  upgrade (sharpen, plating, trail boots) between maps.
- **The next step is always on screen** — Wren the Spotter acts first each
  round, contact starts in round 1, and a hint bar names the one click that
  matters now. Units glide between tiles, shots trace their arc, and a tiny
  WebAudio synth voices marks, hits and misses (M mutes).
- **Waiting is a decision** — WAIT guards: raiders hit that keeper at −20%
  until their next turn, listed in every preview. Balance is simulation-
  checked: a greedy squad clears the campaign in 10–18 rounds a map and
  still buries keepers doing it.

## Controls

- Click a blue tile to move, click a raider for the shot preview, click
  again (or ENTER) to fire
- 1 move · 2 fire · 3 ability · 4 / SPACE wait · ESC cancel aim
- R retries a lost map or restarts the campaign

## Layout

- `game/src/campaign.js` — the five maps, waves and upgrade choices
- `game/src/units.js` — the six classes and four raider kinds
- `game/src/grid.js` — terrain, movement reach, range bands, sight lines
- `game/src/combat.js` — damage preview with named reasons, shot resolution
- `game/src/enemy-ai.js` — how a raider spends its turn
- `game/src/render.js` — all drawing: board, turn order, panels, log
- `game/src/main.js` — state, turn flow and input
- `main.ts` — hands game/ + screenshots/ to /output with a dossier
- `screenshots/` — four real renders of the game (cover first)

MIT licensed. All names, art and maps are original.
