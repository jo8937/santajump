# Run locally

Use Node.js 22.18 or newer. From a clean checkout:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3002. For static hosting, run `npm run build` and serve the repository root (including `index.html`, `build/`, `assets/`, and `static/`). The generated bundle is not checked in.

Browser checks: `npx playwright install chromium`, then `npm test`. An existing compatible binary can be selected via `CHROMIUM_EXECUTABLE`.

# Game Concept

Santa lost her gift bag in top of the tree?

## (1) Click to jump and find her bag

![game](https://github.com/jo8937/santajump/blob/master/assets/info-start0.png)

## (2) Get gift bag

![game](https://github.com/jo8937/santajump/blob/master/assets/info-goal0.png)

## (3) Ending CG

![game](https://github.com/jo8937/santajump/blob/master/assets/info-ending.png)

# Demo Play

http://game.nostia.com

