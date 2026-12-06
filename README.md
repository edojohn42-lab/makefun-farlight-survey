# FARLIGHT SURVEY v4 — Fuel is finite. The dark is not.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/edojohn42-lab/makefun-farlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/edojohn42-lab/makefun-farlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An entry for make.fun's **space exploration game** contest ("Make the best
space exploration game") — the bounty page is
[make.fun/bounty/best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Farlight Survey** is a complete space exploration game. You pilot the
survey skiff **the Moth** through one procedural star system — the Farlight
Reach — of painted worlds and uncharted signals. Thrust burns fuel; drift is
free but uncontrolled. A scan pulse answers what a signal holds *before* you
spend the fuel to reach it. Forty-four kinds of discovery wait out there
across 150 sites — ice comets that redraw your route, a data core the Far
Gate demands, a derelict to salvage, engine and scanner parts, a storm chart,
a survivor to rescue, an artifact to take or seal, and mines that punish the
careless — and every one of them changes your next move. All the while the
Flare Front, a wall of plasma, sweeps across the system toward the Far Gate.
Reach the Gate with at least 1,200 Survey Data before the storm closes it,
and the run is graded S to D on what you found, what you kept, and who
you saved.

**New in v4** — the Moth remembers, additive on v3 (every v3 system, screen
and element is unchanged). A new `memory.js` keeps the run's branched
choices, its first ground and each world it strips bare, and reads them back
in three places: a THE MOTH REMEMBERS panel under the flight Survey Log, the
choice card's footer ("THE MOTH WILL REMEMBER THIS CHOICE"), and a remembered
line on the Survey Complete screen. The memory works, too: a rescued survivor
watches the dark for you — an un-scanned mine inside warning range is marked
REMEMBERED DANGER over its shroud before it can wake. The Reach grows in the
tables: four new find kinds (a pilgrim ship, a silent bell, a sunken crown, a
glass garden) take the finds to 44 inside the same 70-signal deal, and a sixth
material grade — SANCTIFIED — takes the catalogue to 132. The painted light
deepens on every world: a three-pass rim (atmosphere halo, soft underpass,
bright core) on all 80 planets, a rim-lit hull and deck streak on the rover,
and glowing laurels around the grade.

**New in v3** — the chart is now a true orbital chart, additive on v2
(every v2 system, screen and element is unchanged): the sector is drawn as
concentric glowing rings around the STAR CORE, every body and signal
painted on its ring with a callout naming its real property; a legend, a
sector overview with live counts (planets, signals found, threat level),
and top pills for fuel, hull, storm and survey data frame the chart; and a
selected-object panel shows any body's painted portrait, its requirement
and reward rows, and a SET COURSE button that plots a real gold route to
it in the flight view. The chart pans (drag or WASD) and zooms (wheel),
and clicking any body selects it.

**New in v2** — a visual strengthening pass, additive on v1 (every system,
screen and element of v1 is unchanged): the Moth has been repainted to her
concept lines — a compact coral-and-white skiff with a teal glass canopy and
her signature great gold ring drive with its cyan core, at idle and under
full thrust with twin flame trails streaming astern — and the Flare Front
now burns like the concept's sun-wall: a brighter, more turbulent plasma
texture, flame tongues licking ahead of the face, a glowing rim seam, and
storm light thrown further into the dark ahead of the wall.

## Controls

- **W / S** — thrust · brake
- **A / D** — turn (drift is free: cut the engine and coast)
- **SPACE (hold)** — scan pulse: it names what a signal holds
- **E** — interact (harvest, salvage, rescue, take or seal)
- **M / TAB** — orbital chart view: click a body to select it, SET COURSE
  (or Enter) to plot its route, drag / WASD to pan, wheel to zoom

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no libraries, no network — plain static files under `game/`,
played from its own files in a desktop browser. Every hero subject is an
original painting made for this game (see `PALETTE.md` for the locked palette
and light), chroma-keyed into a sprite; effects are drawn in code.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`, exactly as the kit prescribes.

## License

MIT — see `LICENSE`.
