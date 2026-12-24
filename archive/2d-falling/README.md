# The Last Flight (working title)

A casual falling game about a chick inventor and his home-made plane wings.
This is step 1, a grey-box prototype: plain shapes, to find out whether falling
and steering is fun. The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5180. To play on a phone on the same Wi-Fi, use
`npm run dev -- --host` and open the "Network" address it prints.

## Controls

Hold the left or right side of the screen, or the left or right arrow key.
Tap, or press Space, to start and to fly again.

## Tuning

Every value is in [src/config.ts](src/config.ts), with a comment on what it does.
Save the file and the game reloads.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game with live reload |
| `npm test` | Checks that every row of branches can be passed. Run it after tuning |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds into `dist/` |
| `npm run preview` | Serves the built game |
