---
name: verify-pachinko
description: How to prove a pachinko change works. Use after changing a board (machines/<id>/machine.json), physics, layout, launch or rules in this project, after adding a machine, and before calling any such change done. Covers the Monte Carlo heatmaps and which other checks to run.
---

# Verify pachinko

Run from the project root. `PACKS.md` and `CONTRIBUTING.md` describe the tools.

## Heatmaps: after any change to how balls move

That means `machines/<id>/machine.json` (board or physics), a new machine, `src/physics.js`, `src/layout.js`,
or the launch code in `src/game.js`. Art, sound and text changes do not need it.

```bash
node paths.mjs 1000
```

- Always run every machine. `node paths.mjs 1000 <id>` replaces the whole of `reports/paths.html` with that one machine.
- Copy the old `reports/paths.html` to a temporary folder first, so there is a before to compare with. If there is none,
  make one from the code before your change.

Fail, and fix the board, if a machine prints any of:
- `lodged spots` other than `{}`
- `stalled >1s`, `left the board` or `never finished` above 0

Then open `reports/paths.html` and look at the heatmap of each machine you changed (after a physics or layout change,
all of them). Compare with the before:
- areas balls no longer reach, or one channel taking most of them
- blue rings: nails never touched; more of them than before needs a reason
- `sensors never reached` that were reached before
- orange crosses: anti-stall bumps. For more than one or two, run `node tools/nudges.mjs 10000 <id> --why`

Doors stay at rest and balls do not collide here, so parts that only open during play (`denchu`, `attacker`, most
tulips, the owl cards, the emoji hug pockets) normally show as never reached. The heatmap says nothing about payback or jackpots.

## Other checks, by what changed

| Changed | Also run |
| --- | --- |
| A board | `node tools/check.mjs <id>` (the check pull requests must pass), `node tools/split.mjs <id>` for payback |
| `src/physics.js`, `src/layout.js` | `node tools/parts.mjs`, `node tools/rest.mjs` and `node tools/check.mjs` |
| `src/game.js`, `src/models.js` | `node tools/rules.mjs` and `node tools/check.mjs` |
| Anything seen on screen | build, then `node tools/shot.mjs <id> "<steps>"` and look at the picture |

## Report

Give the machines run, the failures if any, what changed in the heatmap, and a link to `reports/paths.html`.
Say which checks were skipped.
