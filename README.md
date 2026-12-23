# Cinder Dunes Kart GP

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/achields/kart-racer-cinder-dunes-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/achields/kart-racer-cinder-dunes-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entry for the Make.fun bounty "Make the best kart racer game":
https://make.fun/bounty/best-kart-racer-game-20261222-1600

A top-down desert kart racer in one static page: eight karts on
a cactus-lined circuit, three laps, item crates, boost pads,
drifting for mini-turbos, and a podium at the end. You start
fifth on the grid against seven rivals who pick lanes, brake
for bends, overtake, use their items and rubber-band gently so
the pack stays a race.

## How to play

Open `game/index.html` in a desktop browser (or run
`node serve.ts` and visit the printed address). No network, no
build step, no assets: every pixel is canvas, every sound is
synthesised WebAudio.

- **Arrows / WASD** drive, **Shift** drifts (hold it through a
  bend, release for a mini-turbo), **Space** uses your item
- **P** pauses, **M** mutes; the menu also works with the mouse
- Pick your kart colour and one of three difficulties:
  Sunday Drive, Desert GP, or the Cinder Cup

## The race

- Item crates give a rubber-banded roulette: Turbo and Triple
  Peppers for speed, a Bubble Shield, an Oil Slick to drop
  behind you, and a Seeker Comet that hunts the kart ahead
- Gold pads boost, sand slows you down, oil and comets spin
  you out unless your shield is up
- Live standings with gaps, a minimap, speedometer with drift
  charge, lap and best-lap timing, wrong-way warning, and a
  podium with the full classification and your lap times

## Layout

- `game/` the playable game: `index.html`, `style.css`, and
  `src/track.js` (circuit), `src/audio.js` (synth sound),
  `src/main.js` (race, AI, rendering, HUD)
- `main.ts` copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via the kit library in
  `vendor/makefun-game.ts`, copied unchanged
- `screenshots/` four real renders of the game at 1280x720
- `serve.ts` a tiny localhost server for play-testing

## License

MIT \u2014 see `LICENSE`.
