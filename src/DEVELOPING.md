# AETHERIA source

The game ships as one HTML page, but it is written as 27 JavaScript modules that `build.py`
joins into the `/*__GAME__*/` slot of `shell.html` (in this order; later modules extend earlier ones).

| Module | What it does |
| --- | --- |
| js1 | Renderer, settings and graphics presets, the city generator, buildings and their shaders, traffic and pedestrians |
| js2 | Player state, physics, models (pilot, car, jet, drone), drones and bolts, saving |
| js3 | Economy, contracts, HUD, maps, menus, input and the **main loop** |
| js4 | Devices and the Nexus Armory |
| js5 | Save codes, merging, moving progress between sites |
| js6 | Multiplayer (Render relay or PeerJS) |
| js7 | Visual keyboard (K) |
| js8 | Device loadouts (L) |
| js9 | Ascension: endless levels, directives, mastery (N) |
| js10 | Building interiors, homes, indoor contracts |
| js11 | Tutorial and Field Guide (U) |
| js12 | Sky Arenas and practice drones (Y, P) |
| js13 | Address search (I) |
| js14 | Study screen |
| js15 | City life: walking pedestrians, crowds, birds, people indoors |
| js16 | Hub (O): wardrobe, emotes, crews and districts, events, season pass, daily reward, achievements |
| js17 | Creator: home decorating and race courses |
| js18 | Game feel (damage numbers, kill feed…) and touch controls |
| js19 | Public rooms, Quick Play, accounts, cloud saves, leaderboards |
| js20 | Orbital Lance in arenas |
| js21 | AI pilots, Sky Royale, arena bots |
| js22 | Build mode (C) |
| js23 | Pets and the daily Item Shop |
| js24 | Sound and music |
| js25 | Story campaign, smarter bots, build edits, pet abilities |
| js26 | Event bus (`GAME.on`), build stamp, "Report a problem" |
| js27 | Pilot Journey (step-by-step unlocks), chat filter and muting, accessibility (interface size, colour assist, calm camera) and key remapping |

## Build, test, deploy

```
cd src
python3 build.py           # joins the modules, checks for duplicate names and syntax errors
python3 build.py --test    # also runs the automatic smoke tests
```

The build refuses to finish if two modules declare the same top-level name or if there is a syntax error.
Inside this repo it also writes `../public/index.html`, which is what Render serves, so commit and push to deploy.

The smoke tests (`tests/smoke.py`) boot the game in headless Chromium and check that the game starts,
contracts and the story work, every Hub tab renders, pets hatch, building/editing works, arenas with bots,
the Orbital Lance, Sky Royale, interiors, save codes and the music engine all work, and that no errors happen.
One-time setup for the tests:

```
pip install playwright && python3 -m playwright install chromium
mkdir -p test && cd test && npm install three@0.170.0 peerjs@1.5.5
```

## Rules that keep the game stable

- **Listen, don't wrap.** For new features use the event bus instead of replacing core functions:
  `GAME.on('kill' | 'contract' | 'death' | 'start', fn)`. Wrapping still works, but use a unique name
  for the saved original (the build checks this).
- **The main loop is fault tolerant.** Each system runs inside `safe(name, fn)`; if one throws, it is skipped
  for that frame and reported (Pause → Report a problem) instead of freezing the game.
- **Run `python3 build.py --test` before every push.**
