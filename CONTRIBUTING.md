# Add a machine

A machine is a folder: `machines/<id>/machine.json` and its art. You do not need to touch the game's code.

## 1. Start from one that works

```bash
npm install
cp -r machines/koi machines/mymachine
```

`koi` is a good base for a wooden board (round, tulips, mechanical digits) and `neon` for a modern one
(arched, with a screen). In `machine.json` change:

- `id`: the folder's name, in lower-case letters, digits and dashes
- `name`, `maker`, `tagline`: what the cabinet says. `maker` is an invented brand
- `author`: `{ "name": "You", "url": "https://..." }`. The game shows it, and it stays with the machine
- `palette`, `style`, `story`: yours

Add the id to `machines/order.json` where you want it in the hall. Without that it goes at the end.

## 2. Lay out the board

Units are centimetres from the middle of the board, y up. A ball is 1.1 across. `board.elements` are
the parts and `board.nails` the nail runs; [PACKS.md](PACKS.md) lists every kind. Every board needs an
`attacker`, the jackpot door.

```bash
node tools/view.mjs mymachine      # reports/mymachine-plan.png: walls, nails and ball trails (needs rsvg-convert)
node tools/rest.mjs mymachine      # every spot where a ball could come to rest
node tools/play.mjs mymachine      # full rules, no screen: payback, jackpots, where balls went
```

What helps:

- Tune with `play.mjs`, not by eye. One nail beside the start pocket can change its rate two to four times over.
- Keep hand-placed nail rows steeper than about 25°, or set `gap: 0.6`. A shallow row is a shelf.
- Leave either no gap beside a wall or more than a ball's width. In between, balls lodge.
- On a round board keep side pockets at y -6 or higher, clear of the launch rail.

## 3. Draw it

`art/board.svg` is the printed playfield, 40 x 48 cm, drawn at 1120 x 1344. SVG, PNG, JPG and WebP all
work, from any drawing program. You replace the copied files with your own, or write a generator
at `tools/art/<id>.mjs` and run `npm run art -- mymachine`, which gives it the real pocket positions to draw around.

## 4. Play it, then check it

```bash
npm start
npm run check -- mymachine
```

The check wants a valid manifest with an author, no reachable spot where a ball can rest, and a
payback between 40% and 600% over 1,500 balls. To share the machine without a pull request, send people
`packs/mymachine.pachi.zip`; they drop it on the game.

## 5. Open the pull request

Commit only `machines/<id>/`, the line in `machines/order.json`, a row in the README's table, and
`tools/art/<id>.mjs` if you wrote one. `packs/` and `dist/` are built, so they stay out. Add a
screenshot. One machine per pull request.

**What gets in:** original themes, names and art. No real manufacturers' names, no characters or art
you do not have the rights to, and nothing you would not show in a public arcade.

**What you agree to** (in full: [LICENSE-MACHINES.md](LICENSE-MACHINES.md)): you made the machine; it stays
yours, and you can sell it; Carter Cole may include it in the game, paid versions included, without
payment; everyone may play and share it for free; and your name stays on it.

# Change the game

Fixes and new board parts are welcome too. Open an issue first for anything large. If you add an element,
nail run or display kind, document it in PACKS.md. Changes to the code come under the Contributions section of
[LICENSE.md](LICENSE.md). Run `npm run check` with no arguments: physics changes move every machine.
