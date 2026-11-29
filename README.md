# Lantern Clash — Ember vs Boulder

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mikonico20001215-commits/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mikonico20001215-commits/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game on one screen, built for make.fun's
"Make the best two-player fighting game" bounty. Two original fighters duel on a
lantern-lit rooftop at dusk: **Ember, the Foxblade** — a swift fox striker with a
dashing fire slash — against **Boulder, the Stone Monk** — a slow, heavy golem
whose slam shakes the ground. Best of three rounds, 60 seconds a round, with
health bars, special meters, blocking, hit-stop, knockback, screen shake and a
KO slow-motion finish.

## How to play

Two players share one keyboard; the mouse works the menus.

| | Player 1 — Ember | Player 2 — Boulder |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S | ↓ |
| Punch (fast, short) | F | , |
| Kick (slow, long) | G | . |
| Special (full meter) | H — Foxfire Dash | / — Mountain Slam |

- **Special meter** (gold bar under each health bar) fills as you fight. A full
  meter glows READY and your special spends it.
- **Block** while standing to cut a hit down to 1 chip damage — but you cannot
  block while jumping or mid-attack.
- **M** mutes the sound, **P** or **Esc** pauses. Click or press **Space** to
  start, and **REMATCH** (or Space) after the winner screen.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

Static files only — no build step, no network requests, no external assets. All
art is drawn as vector shapes on canvas and all sound is synthesised with
WebAudio.

## Layout

- `game/index.html` — the page; `game/src/main.js` boots the loop
- `game/src/config.js` — every tuning number, fighter stats and colours
- `game/src/fighters.js` — fighter state machine, attacks and hitboxes
- `game/src/world.js` — the match: rounds, timer, hit resolution, effects
- `game/src/render.js` — the stage, fighters, HUD and screens
- `game/src/input.js` — keyboard and mouse for both players
- `game/src/audio.js` — synthesised WebAudio effects
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=`)
- `game/src/random.js` — seeded RNG for repeatable scenes
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — real renders of the game's own code

## Screenshots

The four shots are staged by the game's own code (`?shot=title|fight|special|ko`
with `&seed=1`): the title screen with both fighters and the controls, a
mid-fight exchange, a special move landing, and a round ending in a KO.

---

Built for the [make.fun](https://make.fun) bounty
[best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
Original game, art, sounds and names — no commercial game was copied.
