# The Last Flight: game design

> Working title. Other games already use this name, so it may change before
> launch. In code, the title lives only in `src/config.ts` (`GAME_TITLE`).

## The idea

A chicken wishes he could fly. His own wings are no use, so he builds himself a
pair of mechanical ones, straps them on and jumps off a cliff.

It is a **3D** game seen **from behind the chicken**. The player steers him with
**direction buttons**, as if flying the bird, through a canyon full of obstacles.

> Changed on 24 December 2026. The first prototype was a flat 2D falling game.
> It is kept in `archive/2d-falling`.

## Story

It plays before the first flight. It can be skipped, and watched again from the
title screen.

1. A chicken watches birds cross the sky and wishes he could fly.
2. He runs, flaps and falls on his face.
3. In his workshop he builds wings out of wood, canvas and brass gears.
4. He stands at the edge of the cliff and opens them.

Every flight is his "last flight", until he goes back and builds better wings.

## Controls

| Action | Phone | Desktop | Built |
| --- | --- | --- | --- |
| Steer left, right, up, down and diagonally | Round direction pad | Arrow keys or W A S D | Yes |
| Light a firework | Firework button | Space or Enter | Yes |

Let go and he glides level, slowly sinking.

## Structure of a flight

One endless flight. It gets faster and the gaps get tighter. The score is points:
one for each metre, plus what he collects and smashes. The scenery will change along the way: canyon (built), then
forest, storm and cave.

Obstacles so far: rock columns, fallen trunks, stone gateways, and trees leaning
in from the walls. Some fallen trunks burn, which is only for show.

A higher score brings new dangers. Each one is announced, and turns up at once:

| Score | Danger | What it does |
| --- | --- | --- |
| 250 | Crows | Sweep from side to side together, so the opening moves with them |
| 450 | Piranhas | Ripples show where they wait. Then they leap out of the water |
| 650 | Bats | A swarm in which each flutters its own way |
| 900 | Goblin archers | Shoot burning arrows from watchtowers on both sides |
| 1,200 | Fire | Burning logs, fired across the canyon |
| 1,600 | Lightning | Thin beams and rings show where it strikes |
| 2,200 | Double trouble | Two dangers in one place, more and more often |

A **close call**, passing something with less than 60 cm to spare, is worth 15 points.

There is always a way through that the steering can reach.

## In the air

| Pickup | What it does | Points |
| --- | --- | --- |
| Coin | Comes in trails of five that usually show the safe way | 10 each |
| Wind gush | Throws him towards the next opening, a little faster | 20 |
| Firework | He starts with one and can carry three. Lit, it makes him much faster for 2.2 seconds, and he smashes through everything while the sparks last | 25 for each smash |
| Blue egg with a ring | **Push all**: shoves away everything in the next 150 metres | 10 for each |
| Purple pair of eggs | **Clone**: two see-through clones fly beside him for 12 seconds. They collect things too. If he crashes he becomes one of them, so two clones are two more chances until they leave | |
| Red egg with wings | **Rebirth**: he carries it until he crashes, then flies on, safe for 2.5 seconds. One at a time | |

## Sound

The music and the coins are from OpenGameArt. Their licence is CC0: free to use, also
commercially, without credit.

| File in `src/sound` | Made from |
| --- | --- |
| `tracks/grasslands.mp3` | [GrassLands Theme](https://opengameart.org/content/grasslands-theme) by DST |
| `tracks/overworld.mp3` | RPG Overworld, from [2 Whimsical RPG Themes](https://opengameart.org/content/2-whimsical-rpg-themes) by KarateStudios |
| `tracks/rising-moon.mp3` | [Fantasy: Rising Moon](https://opengameart.org/content/fantasy-rising-moon) by RandomMind |
| `tracks/chest-of-adventure.mp3` | [Chest of Adventure](https://opengameart.org/content/chest-of-adventure) by Eldritch Grim |
| `coin.wav` | [Coin Drop](https://opengameart.org/content/coin-drop) by Vinrax |
| `coins.wav` | [Purchasing Sound Effect](https://opengameart.org/content/purchasing-sound-effect) by Spring Spring |

The player picks one of the four tracks on the Music screen. GrassLands, the calmest,
plays until then. Each is cut to loop, and only the chosen one is downloaded. The list,
the loops and the names are in `tracks.ts`.

The music is low and muffled on the menus, opens up in flight, and sinks away after a
crash. A coin is a recording with the ring of metal added, higher for each coin in a
row. Every power has rising notes, then a sound of its own. These and the other
sound effects are made by the game itself, in `effects.ts`.

## Equipment

All of it is **free and open from the start**. Every item has a good side and a bad
side, so there is no best kit, only one that suits the player. He puts it on in the
workshop, which also has six canvas and six trim colours.

| Slot | Item | Good | Bad |
| --- | --- | --- | --- |
| Wings | Canvas | Steady | Nothing special |
| | Swallow | Sharp, fast turns | Sinks quickly, flies faster |
| | Albatross | Slow and floaty | Turns slower, wind pushes harder |
| Engine | Clockwork | Steady | Nothing special |
| | Kettle | Strong climb | Heavy to turn, flies faster |
| | Propeller | Fast sideways | Climbs slower |
| Tail | His own | Steady | Nothing special |
| | Rudder | Stops drifting sooner | A little slower sideways |
| | Kite tail | Steady in wind | A little slower to climb |
| Head | Goggles | Steady | Nothing special |
| | Miner's lamp | Sees further in bad weather | Slower to answer |
| | Rain hat | Rain and snow barely slow him | Catches the wind |

## Weather

The first 170 metres are clear. After that the weather changes every 120 to 240
metres, blending from one to the next. Gusts swell, drop and turn round, and draughts
lift him or press him down. The name and the wind's direction show under
the score.

| Weather | What it does |
| --- | --- |
| Wind | Pushes him sideways, up and down, in gusts |
| Rain | He sinks faster and climbs slower |
| Fog | He sees less far |
| Storm | Strong wind and draughts, heavy rain, and lightning far away. Coins count double |
| Sandstorm | Strong wind, and he sees less far. Coins count double |
| Snow | Slows his steering, some wind, he sees less far. Coins count double |

The course allows for the weather on the way and for the kit he wears, so there is always
a way through. The tests fly all 81 kits to prove it.

## Leaderboard

The 20 flights with the most points, with nickname, wings and distance. One row per player, holding their
best. No account: saving is optional and asks only for a nickname.

## Losing

For now one hit ends the flight and the wings fly apart. Later the wings take
**three hits**: they crack, they lose pieces, then they break.

## Collecting (later)

Coins only give points for now. They could later buy repairs, fireworks or extra
colours.

## More power-ups (later)

**Glue**, which repairs a wing, once wings can be damaged.

## Build order

1. **3D prototype with the story.** Built. The question to answer: *is flying
   him fun?*
2. **Workshop, weather and leaderboard.** Built. The leaderboard needs its Supabase
   project before others can use it.
3. **Coins, fireworks, power-ups, birds and bats.** Built.
4. **Wing damage and something to spend coins on.**
5. **More scenery**, and a more detailed chicken made in Blender if the
   one drawn by code is not enough.
6. **Launch.** Web first, then Android and iOS.

**Waiting until people play it:** ads and extra characters.

## Still open

- The final name
- What coins can buy
