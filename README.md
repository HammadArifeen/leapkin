# Leapkin

A daily game that lives in a Reddit post, made for Reddit's Game of the Day
hackathon (December 2026). Two modes on one desk:

- **Leapkin** (hop): hop over the stationery, grab gems, one hit ends the
  run.
- **Leapkin Drift**: drift a kart round a dark track, boost, auto-fire at
  swarms of bugs (fast skitters, armoured beetles, goo-spitting spitters)
  and last 3:00.

Everyone plays the same seeded day, with daily tries, Today and All-time
boards for each mode, streaks, a sticker book, and (in hop) ghosts of other
players.

How to play, the daily rules and build steps are in
[reddit/leapkin/README.md](reddit/leapkin/README.md). The hackathon write-up
is in [docs/submission.md](docs/submission.md).

## What's where

| Path | What it is |
| --- | --- |
| `game/`, `framework/` | The hop mode's Godot 3.5 core: rules, hazards and timings |
| `leapkin/` | Leapkin's Godot layer: the page bridge, desk and HUD, effects, touch controls, side quests |
| `leapkin/drift/` | Leapkin Drift: kart, bugs, weapons, upgrade cards, waves |
| `reddit/leapkin/` | The Devvit Web app: HTML screens, server (Hono + Redis), shared types, tests |
| `tools/art/` | Python scripts that draw every sprite, map, UI piece and the pixel font |
| `design/` | Art previews |
| `docs/` | The submission draft and screenshots |

The Godot project exports to HTML5 into `reddit/leapkin/public/godot`
(`npm run export:godot` in `reddit/leapkin`).
