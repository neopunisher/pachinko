![PACHINKO PARLOR](.github/banner.png)

# Pachinko Parlor

A 3D pachinko hall in the browser, with 29 machines to sit down at. Click one, hold Space or the
handle to pull the shooter, and let go to fire a ball down through the nails. Every ball is simulated
against every nail. The money is pretend.

**Every machine is a zip.** The game holds no machine of its own: a board's walls, nails, physics,
rules, story and art all come from its pack. You can make one without touching the game's code, and
[send it in](CONTRIBUTING.md).

![Koi, Night Owl and Honey Clock](.github/wooden.webp)

## Run it

Needs Node 22 or newer, and Python 3 for the little web server.

```bash
npm install
npm start
```

Then open http://127.0.0.1:8765. It wants a keyboard, a desktop-sized window and a decent graphics chip.

| Key | |
| --- | --- |
| hold Space or ↓, let go | pull the shooter and fire |
| ← → | previous, next machine; standing in the hall: from row to row |
| Enter | in the hall: sit down |
| A | auto-shoot at the last pull |
| Z | close-up of the board |
| Esc | back to the hall |
| B, C | buy balls, cash out |
| M, N | sound, music only |
| X | room effects of the future machines on or off |
| L, H | play log, help |

## The machines

| Pack | Name | Kind | The jackpot | Author |
| --- | --- | --- | --- | --- |
| `neon` | CR NEON FEVER 99 | modern | three reels on a screen, 1 in 99 | Carter Cole |
| `graviton` | GRAVITON ZERO 2199 | modern | five balls circling a black hole at once | Carter Cole |
| `koi` | DRAGON GATE KOI 1971 | wooden, 1960s-70s | three mechanical digits, 1 in 35 | Carter Cole |
| `emoji` | CR BIG HUG | modern | a ball in the gold notch, scooped up by hugging arms | Carter Cole |
| `classic` | NISHIJIN TULIP 1968 | wooden, 1960s-70s | three mechanical digits, 1 in 38 | Carter Cole |
| `forge` | DRAGON FORGE 2088 | modern | melt the ice off the vault with glowing balls | Carter Cole |
| `circus` | CIRCUS CANNON 1977 | wooden, 1950s-80s | a ball fired from a cannon and caught on the trapeze | Carter Cole |
| `bitquest` | CR BIT QUEST 88 | modern | three reels on a screen, 1 in 88 | Carter Cole |
| `derby` | GRAND DERBY 1979 | wooden, 1950s-80s | a horse race of ten furlongs | Carter Cole |
| `photon` | PHOTON HARP 3001 | modern | play all four lines of the tune | Carter Cole |
| `owl` | NIGHT OWL POKER 1974 | wooden, 1960s-70s | collect five cards | Carter Cole |
| `goldmine` | CR GOLD RUSH 129 | modern | three reels on a screen, 1 in 129 | Carter Cole |
| `ocean` | CR DEEP OCEAN 199 | modern | three reels on a screen, 1 in 199 | Carter Cole |
| `garden` | BAMBOO GARDEN 1969 | wooden, 1950s-80s | a ball in the red pocket, past the water wheel and bamboo | Carter Cole |
| `scale` | MICRO MACRO 2140 | modern | fill the S, M and L tubes | Carter Cole |
| `orbital` | CR ORBITAL GUARD ZERO | modern | three physical drums, 1 in 159 | Carter Cole |
| `honey` | HONEY CLOCK 1973 | wooden, 1960s-70s | a clock hand | Carter Cole |
| `crane` | PAPER CRANE 1984 | wooden, 1950s-80s | a ball in the gold notch, scooped up by flapping wings | Carter Cole |
| `sakura` | CR SAKURA IDOL 77 | modern | three reels on a screen, 1 in 77 | Carter Cole |
| `matsuri` | MATSURI SMART BALL 1955 | wooden, 1950s-80s | three lines of four on one card | Carter Cole |
| `starfall` | STARFALL 1976 | wooden, 1960s-70s | a ball in a silver bowl | Carter Cole |
| `express` | NIGHT EXPRESS 1972 | wooden, 1950s-80s | every sixteenth ball through the railway points | Carter Cole |
| `raijin` | CR RAIJIN GOLD 319 | modern | three reels on a screen, 1 in 319 | Carter Cole |
| `magnum` | MAGNUM OPUS 2163 | far future | two balls meet head-on in a ring, seven times | Carter Cole |
| `swingby` | SWINGBY BOUNTY 2244 | far future | twenty catches by ships that circle planets | Carter Cole |
| `liberty` | FIVE FREEDOMS 2276 | far future | light five freedoms, one of them by ringing a bell | Carter Cole |
| `aura` | AURA ASCENT 2311 | far future | nine balls that woke and flew off the board | Carter Cole |
| `rime` | WINTER MARSHAL 2350 | far future | grow a crystal of frozen balls until it shatters | Carter Cole |
| `memoria` | SLOW MAGIC 2470 | far future | time runs back and lost balls return as echoes | Carter Cole |

## What is in a pack

```
koi.pachi.zip
├── machine.json     who made it, colours, story, physics, rules, and the board: every pocket, tulip, rail and nail run
└── art/
    ├── board.svg    the printed playfield
    └── spinner.svg  anything else machine.json names
```

- **The board is data.** `board.elements` places prefabs (pockets, tulips, windmills, a screen, a
  clock, the jackpot door) by position in centimetres, and `board.nails` lays runs of nails: fields, arcs, lines.
- **The physics and the picture come from the same data.** `src/layout.js` turns it into walls,
  nails and sensors; `src/machine.js` builds the 3D machine on them.
- **No code runs from a pack.** It is JSON and images. The reader refuses odd paths, more than 200 files
  and more than 48 MB, and SVG is only ever drawn as a picture.
- **It is portable.** Drop a `.pachi.zip` on the running game and it joins the hall.

Sources live unzipped in `machines/<id>/`; `npm run pack` checks and zips them. The whole
format is in [PACKS.md](PACKS.md), and making one from scratch is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Embed it

`npm run build`, then put `index.html`, `dist/`, `packs/`, `audio/`, `LICENSE.md` and
`LICENSE-MACHINES.md` on any static host, and frame it:

```html
<iframe src="/pachinko/" width="1280" height="800" allow="autoplay" title="Pachinko Parlor by Carter Cole"></iframe>
```

Free to do, on any site, as long as playing is free and the credit in the corner and the machine
authors' names stay.

## Licence

Source-available, not open source. In short:

| | The game ([LICENSE.md](LICENSE.md)) | The machines ([LICENSE-MACHINES.md](LICENSE-MACHINES.md)) |
| --- | --- | --- |
| Play, share, change, embed for free | yes, keeping the credit | yes, keeping the author's name |
| Sell | only Carter Cole | the machine's author |

Send in a machine and it stays yours to sell. You also let Carter Cole include it in the game, paid versions
included, with your name on it. The licence files are what count; this table is a summary.

The music was generated with [ACE-Step](https://github.com/ace-step/ACE-Step), an open music model
(`tools/audio/`).
