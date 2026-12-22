# Machine packs

Every machine in the hall is a **pack**: one zip that holds a config and its art. Nothing about a machine is
hard-coded in the game. Drop a `.zip` on the page to install one; the hall is rebuilt and you are seated at it.

```
koi.pachi.zip
├── machine.json        physics, rules, board layout, story, palette, style
└── art/
    ├── board.svg       the printed playfield (40 × 48 cm; the tools draw at 1120 × 1344)
    └── spinner.svg     anything else the manifest names: spinner faces, clock dial, lamps, sprites, reel symbols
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
  "palette": { "a": "#d8322a", "b": "#1f5fa8", "c": "#f0e2b6", "bg1": "#f3ecd6", "bg2": "#e2d6b4", "led": ["#d8322a"] },
  "style":   { "wood": "#7a4a24", "accent": "#b3261e", "enamel": "#efe7d2", "metal": "chrome", "rail": "chrome", "nail": "brass",
               "cabinet": "#7a14a8", "tray": "#d21bd0", "handle": "#ff4fd8" },   // all optional
  "display": { "kind": "mech" },          // see Displays
  "art":     { "symbols": "art/symbols.svg" },   // named art the display uses (optional)
  "story":   { "premise": "…", "howto": "…", "cast": [{ "name": "…", "role": "…" }], "lines": { "win": ["…"] } },
  "physics": { "gravity": 400, "launch": { "vmin": 180, "vmax": 330 }, "nail": { "e": 0.45 }, "wall": { "e": 0.3 } },
  "rules":   { "kind": "mech", "odds": 32, "rounds": 3, "perRound": 10, "payRound": 15, "roundTime": 30, "wingOpen": 4.5 },
  "board":   { "art": "art/board.svg", "frame": { "type": "circle" }, "elements": [ … ], "nails": [ … ] }
}
```

Board units are centimetres, origin at the board centre, +y up. A ball is 1.1 across.

### Rules (`rules.kind`)

| kind | Jackpot comes from | Extra keys |
| --- | --- | --- |
| `lcd` | a spin on the screen, `1/odds` | `oddsHigh`, `st`, `kakuhenShare` (fever), `support` (time saving), `charge: { need, label }` |
| `drum` | the same, on three physical drums | as `lcd` |
| `mech` | three mechanical digits | |
| `clock` | the clock hand stopping on 12 | `hours`, `miniHours`, `miniChance`, `miniOpens` (hours that open tulips) |
| `collect` | lighting every `card` on the board | pockets carry `"card": "K"`; a `lamps` element shows the hand |
| `bowl` | a ball leaving the bowl by its V hole | `missOpens` (tulips that open on a miss) |

All kinds share `rounds`, `perRound`, `payRound`, `roundTime` (the jackpot rounds at the attacker) and
`wingOpen` (seconds a tulip stays open).

### Elements (`board.elements[]`)

Pockets and gates take `id`, `role`, `pay`, and optionally `opens: [tulip ids]` and `card`.
Roles: `start` (pays, feeds the lottery), `denchu`, `tulip`, `side`, `prize`, `gate`, `charge`.

| type | What it is |
| --- | --- |
| `pocket` | open cup with funnel lips (`hw`, `funnel`, `guides`, `style.color`) |
| `tulip` | pocket with two petals that open and close (`style`: `petal`, `body`, `shield: chrome\|brass`, `label` art, `round`) |
| `attacker` | the jackpot door (one per board, required) |
| `gate` | pass-through sensor; `role: "charge"` fills the charge meter |
| `windmill` | spinning blades (`len`, `blades`) |
| `spinner` | round bumper whose printed `face` turns when struck (`r`, `style.rim`, `style.pin`) |
| `lcd` | screen or drum unit with roof and stage hole (modern boards) |
| `warp` | funnel that drops the ball onto the stage |
| `digits` | three-digit mechanical window under a hood (`style.chrome`, `style.color`) |
| `clock` | dial with a hand: the display of a `clock` machine (`art`, `r`, `rim`) |
| `bowl` | "cruun" dish: the ball circles, then drops through one of `holes`; hole 0 is the V hole (`pV`, `delay`, `payMiss`) |
| `lamps` | strip of printed lamps the rules light (`items: [{ id, art }]`, `dx`, `dy`) |
| `dome` | jewel dome lamp (`r`, `color`, `solid`) |
| `plate` | raised printed ornament from the pack's art (`w`, `h`, `solid` radius, `lamp`) |
| `wall` | free-form rail: `pts` or `arc`, `mirror`, `hidden`, `keepOut` |
| `zone` | keep-out area for generated nails |

### Nails (`board.nails[]`)

`hex` (field, with `pattern`: `swirl`, `thin`, `rings`), `sweep` and `column` (rail guides), and the
hand-placed runs `arc`, `line`, `pins`, `block` (`mirror` to place both sides, `fit` to skip nails that would
land in a keep-out or beside a wall). Field nails keep a ball's width clear of hand-placed runs.
When the board is built, any nail that would let a ball come to rest is removed, or the gap is closed with an
extra nail in a hand-placed run. Rails are not changed for you: run `node tools/rest.mjs <id>` to list spots where
two rails (or a level one) would hold a ball, and `node tools/nudges.mjs 10000 <id> --why` to confirm by simulation.

### Displays (`display.kind`)

`lcd` with `scene: "reels" | "idol" | "battle"`, `drum`, `mech`, `clock`, or `none` (collect and bowl machines
say their story lines as captions). Named art: `symbols` (8 cells, 256 px each, odd numbers at even indexes),
`screen` (backdrop), and for the battle scene `hero`, `foe1`, `foe2`, `chest`, `coin`.

### Story lines (`story.lines`)

Each key is a list; one is picked at random. `idle`, `start`, `reach`, `superReach`, `cut`, `lose`, `win`,
`fever`, `round`, `end`, plus `mini` (clock), `oneLeft` and `flush` (collect), `bowl` (bowl), `charged`
(charge meter), `foe1` and `foe2` (battle). `premise` and `howto` show when the player sits down.
