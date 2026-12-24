# SantaJump 🎅

[한국어](README.md) | [日本語](README.ja.md) | **English**

**A simple one-button game, from the snowfields to the stars!**  
Guide an automatically running Santa ever higher in this casual action platformer. SantaJump expands the original 2019 game into a procedurally generated endless ascent while preserving its characters, art, music and controls.

**Can you reach the 10,000m ending?**

## 🎮 [Play now](https://jo8937.github.io/santajump/)

Play in your desktop or mobile browser, with no installation. Select **Game Start** for Endless mode or **Classic mode** for the original fixed stage.

## What makes it fun

The simple joy of jumping with one button! As you master new skills, climbing becomes faster, freer and more exhilarating. Every failed attempt teaches you something, making the next breakthrough all the more satisfying. And the curiosity of wondering what lies just above the clouds, beyond the planets or farther into space keeps you reaching for one more jump. All you need is Space, a click or a tap.

## Controls

Santa runs automatically and turns around at walls. No directional keys are needed.

| Input | Action |
| --- | --- |
| Space / mouse click / screen tap | Jump (hold to adjust basic jump height) |
| Pause button / Esc | Pause; view unlocked skills |
| Sound icon | On / Quiet (BGM off, low-volume sound effects) / Off |
| 1× / 2× | Change Santa's movement and jump speed |

### Skills unlocked by altitude

| Altitude | Skill | How to use |
| ---: | --- | --- |
| 500m | Wall Jump | Press again when you touch a wall and the golden arrow appears. |
| 1,000m | Double Jump | Press again in midair to jump a second time. |
| 2,000m | Air Turn | Hold while descending to slow horizontal movement and falling, then reverse direction. Release after reversing to fall straight down. |
| 3,000m | Sky Step | After using Double Jump, tap twice quickly while descending to launch straight upward. Tap during ascent to select your direction. |

Wall Jump and Double Jump have independent charges; Wall Jump takes priority. Color and effects around Santa show when skills are available.

## Endless mode

- **Procedural maps and learnable patterns:** Platform positions and the order of four opening patterns vary by seed. The generator verifies consecutive reachable landings using the actual jump physics.
- **Varied hazards and platforms:** Horizontal/vertical movement, blinking, ice, crumbling, boost, central spikes and combined mechanics. Watch for meteors and Cthulhu farther up.
- **Gifts and star revivals:** Start with two hats (one revival). Ordinary gifts add +1 and rare starred gifts add +10. Earn another life at cumulative totals of 5 → 10 → 20 → 40 → … → 9,999 gifts. A mid-game fever brings a shower of gifts. Losing your last hat ends the run.
- **Fall recovery:** On the first lap, the camera follows your descent within a limited range. Passed platforms gradually melt away, limiting your chances to return. Use air skills and safe landings to survive.
- **Score chasing:** Track your highest altitude (m), gifts and personal best. From 5,200m onward, you can retry from the last stage reached. Personal records are stored in this browser; online world rankings are not yet connected.

### From snowfields to space

| Altitude | Destination |
| --- | --- |
| 0–1,599m | Icelandic village, snowy mountains, glacier, clouds |
| 1,600–1,999m | Aurora |
| 2,000–4,399m | Moon, Mars, Jupiter, Saturn, Uranus, Neptune |
| 4,400–6,999m | Deep space, distant galaxies, Andromeda |
| 7,000–9,799m | Pulsar, Magnetar, Black Hole |
| 9,800–10,000m | White Hole and the final challenge |

Scenery, weather and lighting effects, and the foreground scroll at different speeds. Beyond 7,000m, skill-based challenges demand greater jump height, while wormholes offer exhilarating bursts of ascent.

**10,000m is the goal of your first sky.** Land on the final special platform to trigger the ending and return to the ground in a new seed. Height, gifts, lives and skills carry over. From the second lap onward, platforms that pass below the screen disappear immediately, raising the challenge as you chase a higher score.

## Classic mode

In the original game, Santa must retrieve her lost gift bag from the top of a tree. The fixed stage, one-button jumps and ending CG are preserved.

<details>
<summary>Original game screenshots (ending spoiler)</summary>

1. Click to jump and find her bag.

   ![Original gameplay](assets/info-start0.png)

2. Get the gift bag.

   ![Original goal](assets/info-goal0.png)

3. Ending CG.

   ![Original ending CG](assets/info-ending.png)

</details>

## Language support

Korean, Japanese and English. On first launch the game detects your preferred supported browser language; you can change it in Options at any time.

## Development

- Phaser 4.3.0 · TypeScript · esbuild
- Node.js 22.18 or newer
- GitHub Pages static hosting

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3002.

For static hosting, run `npm run build` and serve the repository root (including `index.html`, `build/`, `assets/`, and `static/`). The generated bundle is not checked into the source branch.

### Tests

```sh
npx playwright install chromium
npm test
```

`npm test` runs the build, model tests (seeded reachability, collision, movement and game rules), and Playwright browser tests. A compatible Chromium binary can be selected via `CHROMIUM_EXECUTABLE`.

Optional iPhone-profile WebKit smoke tests (browser emulation, not a physical iPhone):

```sh
npx playwright install webkit
npm run build
npx playwright test --config=playwright.webkit.config.cjs
```

### Project documentation

- [Development rules](AGENTS.md)
- [Game design](docs/GAME_DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Art guide](docs/ART_GUIDE.md)
- [Roadmap](docs/ROADMAP.md)
- [QA](docs/QA.md)
- [Progress log](docs/PROGRESS.md)
