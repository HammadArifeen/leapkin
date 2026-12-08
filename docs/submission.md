# Leapkin: Devpost submission draft

Hackathon: Reddit Game of the Day (https://redditgameofday2026.devpost.com/)
Deadline: Tue 2026-12-08, 6:00 pm PT
Categories: **Best Daily Game** (plus any others you enter)

Fill in before submitting:
- Demo post link (pinned hub post in r/leapkin_dev): https://www.reddit.com/r/leapkin_dev/comments/1yeizj5/leapkin/
- App link on developers.reddit.com: https://developers.reddit.com/apps/leapkin
- Source code: https://github.com/HammadArifeen/leapkin
- Video: https://www.youtube.com/watch?v=_gqFZq-5Pao (57 s). The rules want it **under 1 minute** (judges may
  stop watching after that), public on YouTube or Vimeo, filmed on a phone.

Screenshots for the gallery are in `docs/screenshots/` (phone size, in this
order): hop start screen, a hop run, the SWITCH MODE title swap, the drift
start screen, a drift run, an upgrade pick, a drift result, the brawl start
screen, a brawl run, a brawl deal, a brawl boss, the all-twists list.

### Submitting, step by step (owner only)

1. Open the hub post in r/leapkin_dev on a phone and play one ranked run of
   each of the three modes; check every result card and board.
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

Hop over the desk's worst stationery, drift a kart through swarms of bugs,
or brawl with rogue sticky notes. Three modes, one seeded day for everyone,
with everyone's ghosts beside you.

## Inspiration

I wanted a game that fits in a coffee break and always pulls you back for
one more try, which is exactly what a daily Reddit post wants. Leapkin is
that game, with three modes on one desk: a hop-and-dodge arena, a
drift-and-boost shooter and a top-down brawl against rogue sticky notes.

## What it does

Leapkin is a daily game inside a Reddit post, with three modes in one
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
up, half of them hatch in your path, and tougher bugs join: fast skitters,
armoured beetles and spitters that lob goo aimed ahead of your kart. Gifts
pause the game for a pick of two upgrade cards (21 in all); the rare hearts
heal. You have 5 hearts. Last 3:00 if you can. The drift board ranks bugs
squashed.

**Brawl (Leapkin Brawl):** tap SWITCH MODE again for a top-down arena brawl
on the dark tracks. Drag the joystick to walk; your critter carries a toy
blaster that aims at the nearest sticky note and fires by itself, 6 shots
and then a 1 second reload. Shots only carry so far, so where you stand
matters. Tap HOP to jump: in the air nothing can touch you, but you can't
shoot, and you land with a stomp that shoves nearby notes back and dings
them. Rogue sticky notes drop in round after round, with a new kind joining
in each of the first five rounds: red ones dash at you, green saw stickers
bounce off the walls and home in, orange bombers light a fuse when they get
close, blue folders tear into two small runners when peeled, and pink
wizards conjure a ring of ink blobs and fling them. Shoot a bomber and it
goes off where it stands, hurting the notes round it, so bangs can chain.
Every second round you pick one of two deals: a power-up for you (13 in
all) and, on the same card in red, a power-up for the stickies (17 in all).
A boss pad guards each world, and later worlds bring both bosses. You have 3
hearts; beating a boss heals 2, and when you are hurt a peeled note now and
then drops a heart. A run lasts 3:00 at most. The brawl board ranks stickies
peeled.

**Every day:** the same seeded day for everyone, 3 ranked tries per mode,
Today and All-time boards per mode, streaks, a sticker book, 9 characters
(5 to earn, one of them in each mode), and sharing your result as a comment.

## Features

### Hop

- The look: pixel-art "sticker board" style, 9 characters with
  their own animations, 17 detailed desk maps (cutting mat, notebook, cork
  board, graph paper, kraft box, wood desk, chalkboard, blueprint,
  sketchbook, picnic cloth, treasure map, sheet music, board game, comic
  page, jigsaw, desk calendar, postcard), a custom pixel font, every hazard drawn as stationery (rulers, gumballs,
  hazard tape, pinwheels, starburst blasts).
- A border themed to each map: 58 small prop stickers across the 27 maps
  (a compass, key and coin round the treasure map, dice and meeples round
  the board game, chalk and a duster round the chalkboard), placed on
  purpose instead of scattered at random: a chunky prop in the corners and
  one per stretch of each side. The sketchbook, picnic cloth and sheet music
  floors were redrawn for a clearer theme and a calmer centre.
- 9 characters, all cosmetic. Leapkin, Puff, Volt and Mochi are open from
  the start; Duke takes a best hop run of 25 gems and Ember a 3-day streak.
  Three more are earned with a ranked run, one in each mode: Kami in a paper
  hat (35 gems in one hop run), Turbo in a racing helmet (150 bugs in one
  drift run) and Inky the ink-blot ninja (40 stickies in one brawl run). All
  nine play in all three modes.
- Ambient life round every desk: drifting dust, an ant walking the margin,
  a pencil shaving that rolls, a paper plane crossing now and then,
  twinkling stars on the star chart, a blinking LED on the circuit board.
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
- Tap a player on any leaderboard to see their card: best run in each
  mode, streak, stickers and characters unlocked.
- Try any twist any time: **TRY ALL 10 TWISTS** on the Hop start screen
  lists all ten with their side quests, and a tap plays a practice round of
  that twist (nothing is saved).
- A sticker book: finish any run on the day and that day's sticker (its desk
  with its twist slapped on) goes in your book, so even a quick try counts.
- Mobile-first: a tall floor that fills a phone held upright, a joystick
  that comes to your thumb (touch anywhere on the left and it centres
  there, and it trails a long drag so turning back is a short move) and a
  big HOP button in a band under the board; desktop gets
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

- Leapkin's sticker style with strict contrast rules: ten dark tracks
  (night mat, slate, mouse pad, grip tape, record, denim case, star chart,
  circuit board, arcade carpet, play mat), shared with Brawl, a random one
  each run, so the bugs, your yellow boost and white hits always read.
  Each track's border is themed to it: resistors and LEDs round the circuit
  board, tokens and tickets round the arcade carpet, toy cars and cones
  round the play mat. The night mat, slate, mouse pad and arcade carpet
  floors were redrawn for a clearer theme and a calmer centre.
  16-direction karts for all 9 characters, four kinds of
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
  sticker peels off the logo and DRIFT slaps on, and the colours swap. It
  cycles HOP, DRIFT, BRAWL.
- Tuned with playtesting: bugs with hit points that toughen as the clock
  runs, three tougher kinds that join over the run (each with a heads-up
  banner), rarer hearts, and five hearts shown in the window under the board
  with the last one throbbing. A later pass made it harder: faster bugs
  (skitters faster still), spitters from 25 seconds with quicker goo aimed
  ahead of the kart, and half the waves hatching in the kart's path. The bug swarm runs on a spatial grid with
  staggered updates, so even a 140-bug swarm stays smooth.
- Two quiet music loops (Brawl shares Drift's), synthesised by
  `tools/music.py`; they fade in when a run starts and out when it ends.
- A MENU button on the result screen to get back to the start screen.

### Brawl

- A top-down arena brawl on the ten dark tracks: walk with the joystick (or
  arrows / WASD) while your critter's toy blaster aims at the nearest sticky
  note and fires by itself. 6 shots, then a 1 second reload, and shots only
  carry so far, so position matters.
- The blaster kicks back when it fires, spits a shell and twirls on reload.
  Ammo pips sit under the critter, and a reload bar takes their place while
  it reloads. The blaster changes shape with your deals (shotgun, sniper,
  rapid fire).
- The HOP button works here too (Space on desktop). A hop puts you in the
  air for a moment: nothing can touch you, but you can't shoot, and landing
  is a stomp that shoves nearby notes back and dings them. There is a short
  cooldown.
- The critter has a proper walk cycle, a lean, dust at its feet, a hurt face
  and a little cheer when a round is cleared.
- Five kinds of rogue sticky note, joining one at a time over the first five
  rounds. Red dashers show a "!" and shake before they dash, and leave
  after-images. Green saw stickers bounce round, spark off the walls and
  home in. Orange bombers walk at you, light a fuse when close (a red ring
  shows the reach) and go off; shoot one and it goes off where it stands,
  hurting other notes too, so bangs can chain. Blue folders walk at you and
  tear into two small runners when peeled. Pink wizards wear a hat and wave
  a wand that glows while they conjure a ring of ink blobs to fling.
- Every note has feet that scurry, eyes that follow you, brows, a mouth,
  squash and stretch, and tears in two when peeled.
- Stragglers drop in during a round, a few more if you dawdle, and
  everything speeds up as the clock runs.
- Deals every second round: two cards, each with a power-up for you
  (shotgun, sniper, piercing, twin or triple shot, vampire, tanky, speedy
  and more, 13 in all) and, in red, a power-up for the stickies (17 of
  those: reds get beefy, greens go wild, pinks rapid fire, blues tear in 3,
  bigger bangs...).
- A boss pad guards each world: a spinning saw pad that speeds up, reddens
  and cracks as it's hurt and calls in reds, and a one-eyed wizard pad that
  rings itself with blobs and fires them. Worlds get tougher; later ones
  bring both bosses.
- 3 hearts: touching a note, a blob or a bang costs one, and beating a boss
  heals 2. When you are hurt, now and then a peeled note drops a heart you
  can walk over. A run lasts 3:00 at most.
- 23 hand-laid rounds. Notes, bosses and blobs are drawn in code in the same
  1 px sticker style.
- Its own daily: the same deals for everyone, 3 ranked brawl tries, Today
  and All-time brawl boards ranked by stickies peeled (a boss is worth 10;
  ties to the longer run), a brawl result card and share text, and a coral
  and pink start screen.

## How we built it

- **Game:** Godot 3.5 exported to HTML5 (WebGL1), running in a Devvit Web
  post. All three modes live in one Godot project and share the HUD, fonts,
  effects and bridge, so an extra mode adds little to the download (Drift
  added about 0.4 MB).
  A small JavaScript bridge passes the day's config (and mode) in and run
  events out (gems, bugs or stickies, position, final score and a compact
  10 Hz track).
- **Fair dailies:** every hazard spawner and the gem placer has its own RNG
  seeded from the day and its name, so the k-th bomb or gem spot is the same
  for everyone.
- **Server:** Devvit Web (Hono) with Redis for runs, tries, leaderboards,
  streaks, stickers, ghosts and death stamps; the Devvit scheduler creates the daily
  post; realtime relays live positions.
- **Art:** all sprites, maps, UI pieces and the pixel font are generated by
  Python scripts, so the style stays consistent and is easy to tweak. The
  props round each map come from `tools/art/props.py`.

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
  lasting 3:00 takes real skill. Brawl has a test-only bot of its own for
  the same balance checks.
- Ranked Brawl runs were not reaching the boards at first: the server wanted
  a ghost track, and Brawl doesn't record one. That is fixed, with a test,
  and a run that fails to save now says why on the result card.

## What's next

- A community vote for tomorrow's twist.
- Streak flair.
- A community gem jar on the feed card.

## Built with

Godot 3.5, GDScript, TypeScript, Devvit Web, Hono, Redis, Vite, Python
(Pillow, fontTools).
