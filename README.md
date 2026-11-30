# LAST EMBER — Survive the Hollow Night

[![Make the best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/rungkad1111/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/rungkad1111/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**LAST EMBER** is a complete, original survival game that plays offline in a
desktop browser from its own files — no network, no build step, no external
assets. You are **ASH the Emberkeeper** in **Emberwood Hollow**: gather wood,
stone and berries while the sun is up, raise a campfire and a palisade wall
before dark, and survive **5 nights** against the **Hollow Wolves**. Win at
dawn of day 6. Lose when your health — or your hunger — hits zero.

## How it plays

- **Move** with WASD / arrow keys.
- **Gather** with E or click: chop pines for wood (3 chops, 3 wood), mine
  boulders for stone (2 chops, 2 stone), pick berry bushes for berries
  (2 berries; bushes grow back at dawn).
- **Build** with 1 / 2: a **campfire** (5 wood + 3 stone) whose light repels
  wolves, heals you while you stand in it, and burns one wood per 20 seconds
  — feed it with E when you stand near it — and a **palisade wall**
  (4 wood) that blocks wolves while it stands (they chew it down).
- **Fight** with Space: the axe kills a wolf in 3 hits, and a dead wolf drops
  meat (+30 hunger). A wolf's bite costs 12 health.
- **Eat** with F: a berry restores 25 hunger; at zero hunger you starve,
  losing 2 health a second.
- **Day and night**: each day is 75 seconds of gathering light and 45 seconds
  of night. 1, 1, 2, 2, then 3 wolves come each night, circling just outside
  your firelight and waiting for you to step out of it.
- **Score**: a survived dawn is worth 100, a driven-off wolf 25, a build 15,
  each gathered resource 2. P pauses, M mutes, R restarts.

## Feel

- Gathering, building and fighting answer at once: hitstop on axe hits, a
  white flash on a struck wolf, floating "+1 WOOD" / "-12" numbers, screen
  shake on a bite, a flickering fire with rising embers, fireflies at night,
  and a day-night tint that closes in as the sun drops.
- Sound is synthesized live with WebAudio (chop thock, pickup pop, wolf
  growl, bite snap, dawn chime) — no audio files, nothing to download.
- The HUD is the game's spec sheet: day and a sun/moon clock, health and
  hunger bars with numbers, an objectives checklist, inventory with counts,
  craft recipes with costs, and every control labelled at the bottom.

## Play it

Serve `game/` with any static server and open `index.html`, or run
`node serve.ts` and open http://localhost:8080. Press Space or click to start.

## Structure

The game's own source lives in `game/src/`, one file per job:

| File | Job |
| --- | --- |
| `config.js` | Canvas, palette, tuning, recipes, names |
| `random.js` | Seeded RNG for a reproducible Hollow and screenshots |
| `input.js` | Keyboard and mouse input |
| `world.js` | Game state, day-night clock, hunger and health, win and lose |
| `player.js` | Gathering, eating, the axe swing |
| `wolves.js` | Wolf AI: spawn, chase, circle the firelight, chew walls |
| `crafting.js` | Campfire and wall builds |
| `audio.js` | Synthesized WebAudio sound effects |
| `render.js` | All canvas drawing: dusk forest, firelight, HUD, screens |
| `shots.js` | Deterministic screenshot staging from real game state |
| `main.js` | Game state, loop, screens, scoring |

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` and writes `dossier.json` with the
kit's `vendor/makefun-game.ts`.

## Entry

Built for the make.fun bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)
(`best-survival-game-20261130-2200`). License: MIT.
