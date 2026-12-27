# The Last Flight (working title)

A 3D flying game about a chicken who wished he could fly, so he built himself a
pair of mechanical wings. Made with Three.js, TypeScript and Vite.

- The design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)
- Putting it online with Vercel and Supabase: [docs/GO_LIVE.md](docs/GO_LIVE.md)

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5180. To play on a phone on the same Wi-Fi, use
`npm run dev -- --host` and open the "Network" address it prints.

## Controls

On a phone, slide a finger anywhere on the screen to lead him: he moves as far as your finger
does, and stays there when you let go. **Steering**, under More on the title screen and in the pause menu's settings, switches
to a joystick, to tilting the phone or to round direction buttons, and sets how sensitive
swiping and tilting are. While tilting, **Level** makes the way you hold the phone now level
flight. Tilting needs an https address, so it works online but not
over Wi-Fi with `npm run dev -- --host`. On a computer, use the arrow keys, W A S D or the
round buttons.

The firework button,
Space or Enter lights a firework in flight. Space or Enter also starts a flight, and
skips to the next scene of the story. When he carries a sword or a shield, it has a button too, or
Q for the sword and E for the shield.

P, Escape or the button at the top right pauses. The menu that opens has the volume, full
screen and the settings: steering, and how loud the music and the effects are. M turns the
sound off and on, and F full screen. On phones that can vibrate, the settings also switch that off. On the other screens both have a button at the top left.
Browsers only allow sound after the first press. Full screen is hidden where the browser can't do it,
as on iPhones.

## Tuning

Speed, steering, gaps, camera, points and power-ups are in [src/config.ts](src/config.ts), with a
comment on what each value does. Equipment is in
[src/flight/equipment.ts](src/flight/equipment.ts) and weather in
[src/flight/weather.ts](src/flight/weather.ts), missions in
[src/flight/missions.ts](src/flight/missions.ts), and what the shop sells in
[src/flight/looks.ts](src/flight/looks.ts). The gifts for coming back every day are in
[src/flight/visits.ts](src/flight/visits.ts), and the lesson at the start of a player's very first
flight in [src/flight/lesson.ts](src/flight/lesson.ts). Save the file and the game reloads.

## The leaderboard on your computer

Without an account, `npm run board` starts a practice leaderboard that forgets
everything when it stops. Copy `.env.example` to `.env.local`, set
`VITE_SUPABASE_URL=http://localhost:54321` and `VITE_SUPABASE_KEY=practice`, then
run `npm run dev`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game with live reload |
| `npm test` | Checks that every kit can pass every obstacle in any weather, and the leaderboard's rules. Run it after tuning |
| `npm run board` | Runs a practice leaderboard |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds into `dist/` |
| `npm run build:online` | What Vercel runs: the game, plus the old 2D version in `dist/2d` |
| `npm run preview` | Serves the built game |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/flight` | The rules: movement, equipment, weather, places, obstacles, flyers, pickups, missions, shop, hits, and the jokes about them. No drawing |
| `src/world` | Everything drawn in 3D: chicken, equipment, places, weather, flyers, the bosses, the worlds behind the portals, pickups, workshop |
| `src/story.ts` | The opening story and the ending, scene by scene |
| `src/ui.ts` | Screens, words and controls |
| `src/steering.ts` | How swipes and tilting turn into steering |
| `src/workshop-screen.ts` | Picking equipment and colours |
| `src/shop-screen.ts` | Buying looks with coins |
| `src/board.ts`, `src/board-screen.ts`, `src/profile-screen.ts` | The leaderboard, and the name on it |
| `supabase` | The leaderboard's database, and the practice copy |
| `archive/2d-falling` | The first, flat version of the game. Online it is at `/2d` |
