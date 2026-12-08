# Leapkin: Devpost submission draft

Hackathon: Reddit Game of the Day (https://redditgameofday2026.devpost.com/)
Deadline: Tue 2026-12-08, 6:00 pm PT
Categories: **Best Daily Game** (plus any others you enter)

Fill in before submitting:
- Demo post link (pinned hub post in r/leapkin_dev): https://www.reddit.com/r/leapkin_dev/comments/1yeizj5/leapkin/
- App link on developers.reddit.com: https://developers.reddit.com/apps/leapkin
- Source code: https://github.com/HammadArifeen/leapkin
- Video: https://www.youtube.com/watch?v=ELfvXiz_Orc (52 s). The rules want it **under 1 minute** (judges may
  stop watching after that), public on YouTube or Vimeo, filmed on a phone.

Screenshots for the gallery are in `docs/screenshots/` (phone size, in this
order): hop start screen, a hop run, the SWITCH MODE title swap, the drift
start screen, a drift run, an upgrade pick, a drift result.

### Submitting, step by step (owner only)

1. Open the hub post in r/leapkin_dev on a phone and play one ranked run of
   each mode; check both result cards and boards.
2. `cd reddit/leapkin && npx devvit upload` to make a new app version, then
   copy the app page link from developers.reddit.com into the list above.
3. Pin the hub post and copy its link above (the demo link judges open).
4. Source: done, https://github.com/HammadArifeen/leapkin (see "Publishing
   the source" below).
5. On Devpost: paste the sections below, pick the categories, and upload
   the screenshots.

### Publishing the source

Published 2026-12-07 as one fresh commit authored with the GitHub noreply
address (the local working history stays on the local branch
`pre-publish-history` and was never pushed). There is no licence file, so
the code is visible but all rights stay reserved; add one if you want
others to reuse it.

---

## Tagline

Hop over the desk's worst stationery, or switch modes and drift a kart through
swarms of bugs. One seeded day for everyone, with everyone's ghosts
hopping beside you.

## Inspiration

I wanted a game that fits in a coffee break and always pulls you back for
one more try, which is exactly what a daily Reddit post wants. Leapkin is
that game, with two modes on one desk: a hop-and-dodge arena and a
drift-and-boost shooter.

## What it does

Leapkin is a daily game inside a Reddit post, with two modes in one
sticker-and-stationery world. A new **Leapkin #N** post goes up every day, and a pinned hub post
always serves today.

**Hop (Leapkin):** pick a sticker creature and survive the desk. Move with
the joystick, tap HOP to be safe in the air, grab gems. New hazards join as
your gems climb (rulers, bombs, gumballs, hazard tape, shooters, pinwheels,
then Snipper, Pushpin and Gloop). One hit ends the run. Each day has
its own twist (Moon Hop, Gem Rain, Ice Desk...) and side quest: today's board
ranks the quest, the All-time board ranks gems. Ghosts of real players hop
beside you, live players show up with a LIVE tag, and faint stamps mark
where people fell.

**Drift (Leapkin Drift):** tap SWITCH MODE and the title swaps. Your kart
never stops: hold left or right to drift, hold one way to charge a boost and
let go to fire it. It shoots the nearest bug by itself. Waves grow and speed
up, and tougher bugs join: fast skitters, armoured beetles and spitters that
lob goo you have to dodge. Gifts pause the game for a pick of two upgrade
cards (21 in all); the rare hearts heal. You have 5 hearts. Last 3:00 if you
can. The drift board ranks bugs squashed.

**Every day:** the same seeded day for everyone, 3 ranked tries per mode,
Today and All-time boards per mode, streaks, a sticker book, character
unlocks, and sharing your result as a comment.

## Features

### Hop

- The look: pixel-art "sticker board" style, 6 characters with
  their own animations, 12 detailed desk maps (cutting mat, notebook, cork
  board, graph paper, kraft box, wood desk, chalkboard, blueprint,
  sketchbook, picnic cloth, treasure map, sheet music), a custom pixel font, every hazard drawn as stationery (rulers, gumballs,
  hazard tape, pinwheels, starburst blasts).
- Every day feels different: one of 10 twists, each with its own look
  (Moon Hop, Big Hops, Gem Rain, Gem Magnet, Zippy, Ice Desk, Windy Day,
  Tiny Day, Paint Day, Boing Walls), on the feed card, the start screen and
  a slap-down card at the start of every run. Every run also lands on a
  random desk (never the last one).
- A side quest each day: every twist has its own (Stars Caught on Moon
  Hop, Sky Catches on Gem Rain, Seconds Still on Gem Magnet, Floor Painted on
  Paint Day...), and **today's board ranks that quest** while the All-time
  board still ranks gems. It pops in-game as you score it and shows on the
  result card, the feed card and shared comments.
- A sticker book: finish any run on the day and that day's sticker (its desk
  with its twist slapped on) goes in your book, so even a quick try counts.
- Mobile-first: a tall floor that fills a phone held upright, a fixed
  joystick and a big HOP button in a band under the board; desktop gets
  the HUD in columns beside it.
- Extra juice: gem pop rings and sparkles, a confetti stamp every 10 gems,
  NEW hazard banners that slap down and peel away, dust puffs, sticker
  shards when you're out, phone haptics.
- Three late-game enemies: Snipper (65 gems),
  Pushpin (75) and Gloop (85).
- Daily mode: a scheduled post every day, a hub post that always serves
  today, one twist per day, seeded hazards so everyone faces the same run,
  3 ranked tries, a Today board (the day's side quest) and an All-time board
  (gems), streaks, a sticker book, character unlocks.
- Multiplayer: recorded ghosts of real players, a live room over Devvit
  realtime, death stamps, share-as-comment.
- Faster loading: OGG audio, gzipped engine files, an instant HTML start
  screen while the engine downloads.

### Drift

- Leapkin's sticker style with strict contrast rules: seven dark drift
  tracks (night mat, slate, mouse pad, grip tape, record, denim case, star
  chart), a random one each run, so the bugs, your yellow boost and white
  hits always read. 16-direction karts for all 6 characters, four kinds of
  side-view doodle bug, one colour each (red mites, orange skitters, violet
  armoured beetles, magenta spitters and their goo), gumballs,
  starburst booms, zigzag zaps, fading tyre scuffs and squash stains, gift
  and green heart pickups, 15 upgrade icons; a tyre-screech sound.
- Juice: a chunky yellow boost trail, black shadows under
  everything, white hit puffs and bug hit-flashes, a muzzle flash, "X8!"
  combo pops, and a red flash with a beat of slow motion when you're hit.
- Made for a phone held upright: the same tall floor and HUD as hop, every
  distance and speed scaled to it, and hold-left / hold-right steering on
  either half of the screen, with pads under the board.
- Upgrade picks as two sticker cards that slap down over the paused board.
- Its own daily: seeded waves, gifts and card draws, 3 ranked drift tries, Today
  and All-time drift boards ranked by bugs squashed (ties to the longer run),
  a drift result card and share text.
- A SWITCH MODE button on the start screen with an animated title: the HOP
  sticker peels off the logo and DRIFT slaps on, and the colours swap.
- Tuned with playtesting: bugs with hit points that toughen as the clock
  runs, three tougher kinds that join over the run (each with a heads-up
  banner), rarer hearts, and five hearts shown in the window under the board
  with the last one throbbing. The bug swarm runs on a spatial grid with
  staggered updates, so even a 140-bug swarm stays smooth.
- Two quiet music loops, one per mode, synthesised by
  `tools/music.py`; they fade in when a run starts and out when it ends.
- A MENU button on the result screen to get back to the start screen.

## How we built it

- **Game:** Godot 3.5 exported to HTML5 (WebGL1), running in a Devvit Web
  post. Both modes live in one Godot project and share the HUD, fonts,
  effects and bridge, so the second mode adds about 0.4 MB to the download.
  A small JavaScript bridge passes the day's config (and mode) in and run
  events out (gems or bugs, position, final score and a compact 10 Hz track).
- **Fair dailies:** every hazard spawner and the gem placer has its own RNG
  seeded from the day and its name, so the k-th bomb or gem spot is the same
  for everyone.
- **Server:** Devvit Web (Hono) with Redis for runs, tries, leaderboards,
  streaks, stickers, ghosts and death stamps; the Devvit scheduler creates the daily
  post; realtime relays live positions.
- **Art:** all sprites, maps, UI pieces and the pixel font are generated by
  Python scripts, so the style stays consistent and is easy to tweak.

## Challenges

- A tall 160×208 floor for phones held upright, while every device sees
  the same fixed play window, so no one spots hazards earlier than anyone
  else.
- Adding late-game enemies without breaking the difficulty curve.
- Side quests that can't be farmed: nothing can hurt you before the first
  gem, so anything counted then could be run up forever. Quests only count
  after it; standing still and running only count on the floor (you're safe
  mid-hop); each hazard counts once for hop-overs and near misses; and each
  gem raises how far the quest can go. At the limit the counter says GRAB A
  GEM!, and the server applies the same cap.
- A ghost track small enough to store thousands of runs (about 3 KB each).
- Balancing Leapkin Drift: a test-only autopilot
  played full runs headless. The first tuning let it squash every bug that
  spawned, which would tie everyone on the board, and the next was still too
  easy. Now bugs have hit points, skitters, beetles and spitters join over
  the run, and hearts are rare: the autopilot wrecks in a minute or so, so
  lasting 3:00 takes real skill.

## What's next

- A community vote for tomorrow's twist.
- Streak flair.
- A community gem jar on the feed card.

## Built with

Godot 3.5, GDScript, TypeScript, Devvit Web, Hono, Redis, Vite, Python
(Pillow, fontTools).
