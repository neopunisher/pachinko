# Machine packs

Every machine in the hall is a **pack**: one zip that holds a config and its art. Nothing about a machine is
hard-coded in the game. Drop a `.zip` on the page to install one; the hall is rebuilt and you are seated at it.

```
koi.pachi.zip
├── machine.json        physics, rules, board layout, story, palette, style
└── art/
    ├── board.svg         the printed playfield (40 × 48 cm; the tools draw at 1120 × 1344)
    ├── board.height.svg  what stands out of it (optional, see Relief)
    └── spinner.svg       anything else the manifest names: spinner faces, clock dial, lamps, sprites, reel symbols
```

Art may be SVG, PNG, JPG or WebP. SVG is rasterised by the browser as an image, so scripts inside it never run.
The reader (`src/pack.js`) refuses absolute or `..` paths, more than 200 files and more than 48 MB.

## Working on a machine

Sources live in `machines/<id>/` (the unzipped pack). `machines/order.json` is the order in the hall.

| Command | What it does |
| --- | --- |
| `node tools/make-art.mjs [id…]` | Runs `tools/art/<id>.mjs` and writes `machines/<id>/art/*` (checked with xmllint) |
| `node tools/pack.mjs [id…]` | Validates each manifest, writes `packs/<id>.pachi.zip` and `packs/index.json` |
| `node tools/view.mjs <id>` | `reports/<id>-plan.png`: walls, nails, sensors and the trails of a few hundred balls |
| `node tune.mjs <id> [shots]` | Where balls end up per shot power with every door shut; lists stuck spots |
| `node tools/play.mjs <id> [balls] [power] [runs]` | Plays the full rules headless: payback, jackpots per ball, pocket rates |
| `node tools/split.mjs <id,…\|all> [balls] [aim]` | Payback split into pockets and jackpots, with the margin of error; `aim` adds a sweep over pull strengths, `--right 0.8` shoots there while the machine says SHOOT RIGHT, `--set rules.prize=60` or `--set "#sideL.pay=2"` tries a number without editing the file |
| `node tools/rest.mjs <id>` | Every place a ball could come to rest (should print none) |
| `node tools/nudges.mjs 10000 <id> --why` | Balls that had to be shaken loose, and what they were leaning on |
| `node tools/shot.mjs <id> "buy; shoot 0.3-0.9 12; shot x.png"` | Screenshots of the real game with this machine, straight from `machines/<id>` (no pack step) |
| `node paths.mjs 1000` | Path study of every machine: heat maps, stuck balls, nails never touched → `reports/paths.html` (naming one machine replaces the whole report) |
| `node tools/maps.mjs <id>` | The height and normal maps of a machine's art beside the lit result |
| `node tools/parts.mjs [part]` | Checks that every moving part does its job, on an empty board |
| `node tools/rules.mjs` | Checks that every kind of machine pays what its rules say |

The page loads `packs/index.json`, then each zip. After editing a manifest or art: `make-art`, `pack`, reload.
Art does not have to come from a generator: hand-drawn files in `machines/<id>/art/` are packed as they are
(only ids with a `tools/art/<id>.mjs` are regenerated).

## machine.json

```jsonc
{
  "format": "pachinko-pack/1",
  "id": "koi", "name": "DRAGON GATE KOI 1971", "maker": "KAWASEMI", "tagline": "登竜門",
  "author": { "name": "Carter Cole", "url": "https://cartercole.net" },   // who made the machine; shown in the game (url optional)
  "era": "antique",                       // antique = wood cabinet, round board · modern = arch board, LEDs
  "palette": { "a": "#d8322a", "b": "#1f5fa8", "c": "#f0e2b6", "bg1": "#f3ecd6", "bg2": "#e2d6b4", "led": ["#d8322a", "#f0e2b6"] },
  "style":   { "wood": "#7a4a24", "accent": "#b3261e", "enamel": "#efe7d2", "metal": "chrome", "rail": "chrome", "nail": "brass",
               "cabinet": "#7a14a8", "tray": "#d21bd0", "handle": "#ff4fd8" },   // all optional
  "relief":  { "art/spinner.svg": 0.3 },  // depth of a picture in cm (optional, see Relief)
  "show":    { "scene": "void" },         // what happens in the room (optional, see Future machines)
  "display": { "kind": "mech" },          // see Displays
  "art":     { "symbols": "art/symbols.svg" },   // named art the display uses (optional)
  "story":   { "premise": "…", "howto": "…", "cast": [{ "name": "…", "role": "…" }], "lines": { "win": ["…"] } },
  "physics": { "gravity": 400, "launch": { "vmin": 180, "vmax": 330, "rate": 0.75, "scatter": 0.012 }, "nail": { "e": 0.45 }, "wall": { "e": 0.3 } },
  "rules":   { "kind": "mech", "odds": 32, "rounds": 3, "perRound": 10, "payRound": 15, "roundTime": 30, "wingOpen": 4.5 },
  "board":   { "art": "art/board.svg", "frame": { "type": "circle" }, "elements": [ … ], "nails": [ … ] }
}
```

Board units are centimetres, origin at the board centre, +y up. A ball is 1.1 across.

### Rules (`rules.kind`)

| kind | Jackpot comes from | Extra keys |
| --- | --- | --- |
| `lcd` | a spin on the screen, `1/odds` | `oddsHigh`, `st`, `kakuhenShare` (fever), `support` (time saving), `charge: { need, label, each }` (knocks on parts with the role `charge` that fill the meter; `each`: the most one part can add) |
| `drum` | the same, on three physical drums | as `lcd` |
| `mech` | three mechanical digits | |
| `clock` | the clock hand stopping on 12 | `hours`, `miniHours`, `miniChance`, `miniOpens` (hours that open tulips) |
| `collect` | lighting every `card` on the board | pockets carry `"card": "K"`; a `lamps` element shows the hand |
| `bowl` | a ball leaving the bowl by its V hole | `missOpens` (tulips that open on a miss) |
| `hane` | a ball in the V notch of a `hane` centre piece | `flapOpen`, `flapGap` (seconds), `payCatch` (balls for one scooped in); in a jackpot: `flapRound` flaps or `perRound` balls a round, `payRound` each, and only a V in the round earns the next one |
| `vslot` | a ball in any pocket with role `jackpot` | `prize` instead of an attacker |
| `lineup` | `jackpotLines` finished lines on one card | `linePays` (balls for the 1st, 2nd … line), `misses` (lost balls that end the card), `prize` |
| `derby` | the first runner to make `laps` steps | each runner's own `prize` |

All kinds share `rounds`, `perRound`, `payRound`, `roundTime` (the jackpot rounds at the attacker),
`wingOpen` (seconds a tulip stays open) and `gateChance` (how often a gate opens its tulips).
`prize: n` pays a jackpot as n balls at once; such a board needs no attacker.
With the attacker right of x = 4 the screen tells the player to SHOOT RIGHT whenever that pays. `roundTime` is stretched for
someone who shoots slowly, so a slow player is paid the same.

The future machines have four more kinds: `orbit`, `tune`, `forge` and `sizes` (see Future machines).

### Elements (`board.elements[]`)

Pockets and gates take `id`, `role`, `pay`, and optionally `opens: [tulip ids]` and `card`. A pocket can also flap the wings
of a `hane` (`flaps: 1` or `2`) or move a runner of a `track` (`runner: 0`, `steps: 1`).
Roles: `start` (pays, feeds the lottery), `denchu`, `tulip`, `side`, `prize`, `jackpot`, `gate`, `charge` (gates and poppers).

| type | What it is |
| --- | --- |
| `pocket` | open cup with funnel lips (`hw`, `funnel`, `guides`, `style.color`); `flip: true` hangs it upside down; `fit` asks for a size of ball |
| `tulip` | pocket with two petals that open and close (`style`: `petal`, `body`, `shield: chrome\|brass`, `label` art, `round`) |
| `attacker` | the jackpot door (one per board; not needed by `hane`, `lineup`, `derby` or with `rules.prize`) |
| `gate` | pass-through sensor; `role: "charge"` fills the charge meter |
| `windmill` | spinning blades (`len`, `blades`) |
| `spinner` | round bumper whose printed `face` turns when struck (`r`, `style.rim`, `style.pin`) |
| `lcd` | screen or drum unit with roof and stage hole (modern boards); `scale` for a smaller one |
| `warp` | funnel that drops the ball at `tx`, `ty` (default: onto the stage); `tube: [[x, y, z], …]` draws the clear pipe it runs through (`style.color` tints it) |
| `digits` | three-digit mechanical window under a hood (`style.chrome`, `style.color`) |
| `clock` | dial with a hand: the display of a `clock` machine (`art`, `r`, `rim`) |
| `bowl` | "cruun" dish: the ball circles, then drops through one of `holes`; hole 0 is the V hole (`pV`, `delay`, `payMiss`) |
| `lamps` | strip of printed lamps the rules light (`items: [{ id, art }]`, `dx`, `dy`) |
| `dome` | jewel dome lamp (`r`, `color`, `solid`) |
| `plate` | raised printed ornament from the pack's art (`w`, `h`, `solid` radius, `lamp`) |
| `wall` | free-form rail: `pts` or `arc`, `mirror`, `hidden`, `keepOut` |
| `zone` | keep-out area for generated nails |

#### Moving parts

They are real bodies in the simulation: balls are scooped, carried, thrown and knocked by them. Only the main settings are
listed; the defaults work, and `src/layout.js` has the rest. Every part keeps the nail field clear of itself.

| type | What it does | Main settings |
| --- | --- | --- |
| `hane` | two wings that flap open and scoop balls onto a turning wheel; notch 0 is the V. (x, y) = the wing hinge line; it reaches from y + 7 down to y - 9 | `span`, `len`, `notches`, `r`, `speed`, `open` (deg); art: `wing`, `art` (back plate), `style` |
| `rotor` | the wheel alone under a hopper; `prizes: [{ role, pay, opens }]`, one per notch | `r`, `speed`, `funnel`, `art` |
| `lift` | water wheel: scoops balls from a trough at its foot (left side when `dir` is 1) and throws them off the other side about level with its axle | `r`, `dir`, `paddles`, `speed`, `mouth` |
| `tipper` | bamboo trough: fills up with balls, tips when `count` are in and pours them all out of its open end. (x, y) = the pivot | `count` (3–6), `dir` |
| `seesaw` | beam that tips under the balls and sheds them left or right | `len`, `tilt` |
| `cannon` | a ball in the breech is shot out of a barrel that sways. (x, y) = the barrel's pivot; nails keep out of the line of fire | `aim`, `swing` (deg), `speed`, `delay`, `period` |
| `trapeze` | a catcher's cup on a swinging bar, role `jackpot` unless told otherwise. (x, y) = the pivot | `len`, `swing`, `period`, `hw`, `art` |
| `shuttle` | a pocket on wheels running to and fro, role `start` unless told otherwise | `run`, `period`, `hw`, `funnel`, `art` |
| `switch` | railway points: sends each ball to the other side of the last one; it falls out below at x ± 0.8 | `first` (`L` or `R`), `funnel` |
| `popper` | spring bumper that throws a ball off; with `role: "charge"` every knock counts for the charge meter | `r`, `kick`, `art` |
| `bell` | brass bell: rings and swings | `r` |
| `magnet` | grabs a passing ball, holds it, lets it drop. A `reach` of 1.65 catches 10–15% of the balls, more floods what is below | `hold`, `reach`, `dx`, `vx`, `style.beam` |
| `stage` | curved shelf with a gap in the middle | `w`, `depth`, `gap` |
| `holes` | grid of table holes for a `lineup` machine: a slow ball drops in and stays | `cols`, `rows`, `dx`, `dy`, `v` (fastest ball that still drops in) |
| `track` | race panel for a `derby` machine, `runners: [{ name, prize, art, color }]` | `w`, `lane`, `art` |

Things that went wrong before: a level rail holds balls (slope it 12° or more); nails within a ball's width of an open
attacker ramp, or beside a moving cart, trap them; on a round board, side pockets below y = -6 pinch the launch rail.

On a round board nothing stops a ball from riding the rim all the way to the drain: put nails near the top right of the rim
(the `sweep` of the older machines, or a short run) to knock it into play.

### Nails (`board.nails[]`)

`hex` (field, with `pattern`: `swirl`, `thin`, `rings`), `sweep` and `column` (rail guides), and the
hand-placed runs `arc`, `line`, `pins`, `block` (`mirror` to place both sides, `fit` to skip nails that would
land in a keep-out or beside a wall). Field nails keep a ball's width clear of hand-placed runs.
When the board is built, any nail that would let a ball come to rest is removed, or the gap is closed with an
extra nail in a hand-placed run. Rails are not changed for you: run `node tools/rest.mjs <id>` to list spots where
two rails (or a level one) would hold a ball, and `node tools/nudges.mjs 10000 <id> --why` to confirm by simulation.

### Relief

Everything printed or moulded has real depth: raised letters, bevelled edges, pressed-in panels. A picture `art/x.svg` may bring a
grey height map `art/x.height.svg` (or `.png`): 25% grey is level with the sheet, white the highest, black the deepest. Without one
the game works the relief out from the picture. `relief` in the manifest sets how deep a picture goes in cm (0–2). Nothing on
the board may stand higher than about 0.06 cm where balls roll.

In a generator, wrap what stands out in `up(h, …)`: `up(1, …)` the highest, `up(0, …)` level, `up(-1, …)` pressed in;
`flat(…)` leaves shapes out. `files(name, doc)` returns the drawing and its height map together.
`node tools/maps.mjs <id>` shows the result.

### Displays (`display.kind`)

`lcd` with `scene: "reels" | "idol" | "battle"`, `drum`, `mech`, `clock`, or `none` (collect and bowl machines
say their story lines as captions). Named art: `symbols` (8 cells, 256 px each, odd numbers at even indexes),
`screen` (backdrop), and for the battle scene `hero`, `foe1`, `foe2`, `chest`, `coin`.

### Story lines (`story.lines`)

Each key is a list; one is picked at random. `idle`, `start`, `reach`, `superReach`, `cut`, `lose`, `win`,
`fever`, `round`, `end`, plus `mini` (clock), `oneLeft` and `flush` (collect), `bowl` (bowl), `charged`
(charge meter), `foe1` and `foe2` (battle), `catch` and `again` (hane), `line1`, `line2` … and `card` (lineup), `homestretch`
(derby), `load` and `fire` (cannon), `tip` (tipper), `lift`, `roll` and `upright` (a cabinet that turns over), `line` (tune),
`strike` and `blow` (forge), `mini` and `giant` (sizes). `premise` and `howto` show when the player sits down.

## Future machines

Machines nobody could build. They use the same pack format, with a few more things in it.

### Balls that are not steel (`board.matter`)

`matter` names the kinds of ball on a board; the first is what the player shoots. Every setting is optional and counts against a steel
ball (1): `r` (radius in cm, 0.55), `mass`, `gravity` (below 0 it floats up), `drag`, `bounce`, `pop` (seconds until it bursts) and `look`:
`steel`, `lead`, `gold`, `copper`, `ice`, `ruby`, `blue`, `rose`, `dark` or `bubble`. `sizes: ["mini", "steel", "giant"]` puts three of them in order.
`physics.cool` is how fast a hot ball loses its heat.

| element | What it does | Main settings |
| --- | --- | --- |
| `stream` | antigravity: carries balls up (or down, `v` below 0) and lets go of them at its end | `w`, `h`, `v`, `grip`, `spill`; `style.look: "bubbles"` for water |
| `well` | a black hole: balls circle it, sink in and are gone | `r` (how far it pulls), `core`, `v`, `spin`, `drift` |
| `chrono` | a bubble of slow time | `r`, `k` (0.2: five times slower) |
| `burner` | flames: heat the balls in them and slow their fall | `w`, `h`, `rate`, `up` |
| `ice` | a slab that hot balls melt | `w`, `h`, `hp` (how many red-hot balls it takes), `roof` |
| `hammer` | falls on the pocket `of` (role `anvil`) when a hot ball lands there | `side`, `len`, `of` |
| `changer` | a ring that turns balls into another kind (`to`) or a size up or down (`by`: 1, -1) | `r`, `upright`, `from`, `split`, `off` |
| `portal` | two doors in space; `to` names the other one | `r`, `face` (degrees), `exit` |
| `string` | a beam of light from (`x0`, `y0`) to (`x1`, `y1`) that rings when a ball breaks it | `n` (its number in the tune) |
| `score` | lamps that show how far the tune has come | `x0` … `y1`, `lines`, `notes` |
| `grate` | lets balls smaller than `fit` through, the others roll on | `x0` … `y1`, `fit` |
| `gauge` | a glass bin where balls of size `n` pile up | `n`, `of`, `w`, `h`, `label` |
| `sensor` | a plain catcher (role `prize` or `bin`) | `hw`, `hh` |

### Their rules

| kind | Jackpot comes from | Keys |
| --- | --- | --- |
| `orbit` | `need` balls circling the `well` at once | `reach` (how far it pulls in a jackpot); `roll: { need, balls, turn, hold }`: after `need` swallowed balls the cabinet turns over, `balls` rain back out |
| `tune` | playing every line of `tune` on the strings, in order | `tune: [[0, 2, 4], …]`, `linePay`, `bpm`, `rest`; `perRound` notes in a jackpot, `payRound` each |
| `forge` | the hammer breaking the `ice` over the attacker | `crack` (what a blow takes off the ice), `blow` (shots for which a `bellows` gate fans the fire) |
| `sizes` | filling the three tubes with small, normal and giant balls | `fill` and `worth` (three numbers each), `swap` (seconds until the rings change places), `acts: [{ to, split, perRound }]` (what a shot turns into in each round; needs a changer with the id `nozzle`) |

### What happens in the room (`show.scene`)

`void` (black hole, gyroscopes, the cabinet floats and turns over), `harp` (lasers and loudspeakers), `forge` (dragon, braziers, power hammers),
`scale` (a city that grows and shrinks). Scenes are code in `src/show/`; a pack can only choose one. They play at the seat, the player can
switch them off with X, and they keep still for people who ask their computer for less motion.

## Far-future machines (added 2026-12-24)

Six more kinds. Each of the six machines in `machines/` that uses one (`magnum`, `memoria`, `swingby`, `aura`, `rime`, `liberty`) is a worked example.

### Rules

| `rules.kind` | Needs on the board | Its own numbers |
| --- | --- | --- |
| `collide` | a `ring` whose `to` names kinds of `board.matter`, an attacker | `need` (smashes for the jackpot), `paySmash`, `hold` (seconds a ball waits in the ring) |
| `rewind` | gates with role `wind`, an attacker, a matter called `echo` | `wind` (passes that wind the spring), `back` (seconds time runs back), `need` (echoes in pockets), `echo` (how many times an echo pays), `loop`, `split` (in the jackpot) |
| `bounty` | a `ship` (with a `planet`), an attacker | `need` (catches), `bounties` (what the 1st, 2nd … catch pays, then round again), `boost` (pull in the jackpot) |
| `aura` | a `beacon` (it builds its own shaft and the sensor `<id>Crest`), an attacker | `need` (woken balls down the shaft) |
| `grow` | a `seed`, an attacker | `sprout` (parts a FROST gate adds), `fall` (seconds the shattered crystal takes to fall) |
| `liberty` | a `greatbell`, a `commons`, a `press`, a gate with role `conscience`, an attacker | `petition` (5–2000 lost balls), `redress`, `assemble` (2–6), `payAssemble`, `copies` (0–6 sheets), `payToll` |

### Elements

- `ring` `{ id, x, y, r, to, gap }`: the pipe, two mouths (`<id>L`, `<id>R`, role `inject`) and the drain. `gap`: how far the mouths stand off the wall.
- `planet` `{ id, x, y, r, pull, reach, color, rings }`: a disc with gravity (`pull` × 1000 at its surface, nothing beyond `reach`). `lens`: gravity without a body.
- `ship` `{ id, x, y, orbit, period, hw, funnel }`: a hold that circles (x, y); a ball in it has role `bounty`. Keep `hw` at 0.72 or more, smaller wedges balls.
- `beacon` `{ id, x, y, wake, shaft, pay, v }`: balls that have struck `wake` nails fly to it at `v` and come down its shaft.
- `seed` `{ id, x, y, w, h, line, stick }`: the crystal's root, the box it may grow in, the height of THE LINE and the chance that a ball striking it stays.
- `chrono` (a patch of slow time), `dial` `{ x, y, r }` (the rewind clock), `tally` `{ x, y, of, dx, signal }` (a row of lamps fed by a cue).
- `greatbell` `{ id, x, y, size, toll, inertia, speed }`: a pendulum bell. `toll`: the angle in degrees at which it rings; `inertia`: how hard it is to swing (600 with toll 12 rings about once in 25 balls); `speed`: how fast its sound travels.
- `commons` `{ id, x, y, hw, need }` and `press` `{ id, x, y, hw, pay }`: cups whose balls come out again below; `scroll` `{ x, y, w, h }`; `freedoms` `{ x, y, r, a0, a1 }`: five lamps on an arc, in the order religion, speech, press, assembly, petition.

### What the room is told (`cue(name, data)`)

All kinds: `win {kind, prize}`, `round {n, of}`, `door {open}`, `over {total}`.
- `collide`: `inject`, `ringOut`, `smash {x, y, e, n, auto, lit, of, big}`, `lamps {n, of, won}`
- `rewind`: `spring {n, of, x, y}`, `rewind {time, back, split, big}`, `rewound {n}`, `memory {n, of, x, y}`
- `bounty`: `caught {id, n, of, pay, next, x, y}`
- `aura`: `wake {x, y}`, `land`, `crest {n, of, x, y}`
- `grow`: `freeze {x, y, node, parent, depth, k, graft}`, `chill`, `shatter {n, time}`, `shard {x, y}`, `crystal {clear}`
- `liberty`: `toll {id, x, y, e}`, `freedom {i, mask, n, x, y}` (i: 0 religion … 4 petition), `press {x, y, n}`, `assemble {n, of, x, y, go}`, `petition {n, of, granted}`

Scenes: `athanor`, `meadow`, `lounge`, `summit`, `glacier`, `square`.

### Story lines they use

`oneLeft`, `win`, `end` as everywhere, and: `inject` (collide) · `wound`, `rewind` (rewind) · `caught` (bounty) · `wake` (aura) · `chill` (grow) · `free0` … `free4`, `gather`, `redress` (liberty).
