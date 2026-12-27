# The Last Flight: game design

> Working title. Other games already use this name, so it may change before
> launch. In code, the title lives only in `src/config.ts` (`GAME_TITLE`).

## The idea

A chicken wishes he could fly. His own wings are no use, so he builds himself a
pair of mechanical ones, straps them on and jumps off a cliff.

It is a **3D** game seen **from behind the chicken**. The player steers him with
**swipes, tilting or direction buttons**, as if flying the bird, through a canyon full of obstacles.

> Changed on 24 December 2026. The first prototype was a flat 2D falling game.
> It is kept in `archive/2d-falling`.

## Story

It plays before the first flight. It can be skipped, and watched again under More on the
title screen.

1. A chicken watches birds cross the sky and wishes he could fly.
2. He runs, flaps and falls on his face.
3. In his workshop he builds wings out of wood, canvas and brass gears.
4. Deep in the canyon, dangers wait: piranhas, a dragon, Poseidon.
5. He has no idea. He stands at the edge of the cliff and opens his wings.

Every flight is his "last flight", until he goes back and builds better wings.

**The ending.** The first time he flies 5 km, the flight stops for a short film of half a
minute, which can be skipped:

1. The dragon breathes fire at him, and he cuts it to pieces with his sword.
2. Zeus hits his shield. "They took his hearts, one by one. He always found another."
3. He hears wings behind him. Not again, he thinks.
4. It is the birds he used to look up to. They have come to fly with him.
5. He flies like himself, and they follow him. Fireworks.
6. "The dragon would like a rematch."

The flight goes on after a countdown, 500 points richer. The ending can then be watched
again under More.

## Screens

- **Title.** One big button to fly with the daily flight next to it, a red Boss Rush button with three bosses and his best on it, and one row of four small ones: Workshop, Shop,
  Leaderboard and More. More holds what is needed less often: profile, missions, music, steering
  (on phones), the story and the ending.
- **After a crash.** A snapshot of how it ended, with the cause of death and a joke, next to
  his points. There are 43 causes, each with its own picture and three jokes. He wears his
  own feathers and hat in it. The same joke never comes twice in a row. The causes and jokes are in
  `src/flight/deaths.ts`, the pictures in `src/world/portrait.ts`.
- Stopping from the pause screen shows no picture: he turned round and flew home.

## Controls

| Action | Phone | Desktop | Built |
| --- | --- | --- | --- |
| Steer left, right, up, down and diagonally | Slide a finger anywhere to lead him. Or a joystick, tilting the phone, or round direction buttons, chosen under Steering | Arrow keys, W A S D or round buttons | Yes |
| Light a firework | Firework button | Space or Enter | Yes |
| Use a sword or a shield | Its button, there when he carries one | Q and E | Yes |
| Use what he holds: a bomb, a feather, the hook and so on | The round button, with a picture of what is next | R | Yes |
| Pause: resume, settings, volume, full screen or stop | Button at the top right | P or Escape | Yes |

With Swipe he goes where the finger leads him: 18 pixels for each metre. He stops when it
stops, and holds his height and place when it lifts. Wind still blows him aside, a gush
still throws him, and he can't turn faster than with the buttons.

Tilting sets his speed: he brakes when the phone comes back to level, and holds his height
while it is. The shaking of a hand is taken out of the sensor first. Less than half of
the wind is left, because more of it ended most tilted flights. The Level button makes the way the phone is held now level flight.

With the joystick, the buttons and the keyboard, let go and he glides level, slowly sinking.

The joystick and tilting steer more the further the finger slides or the phone leans. Fully
over is the same as a direction button, so no way of steering is faster than another. A quick
flick with the joystick carries on for a moment. However the phone is held at take-off, or after a pause,
counts as level. The sensitivity setting changes how far to slide or lean,
never how fast he turns at most. A finger on the screen wins over tilting, so it also helps when there is no motion sensor.

The game also pauses by itself when the page is hidden, such as during a phone call. It goes
on after a countdown from three. Stopping from the pause screen keeps the points and coins.

## Structure of a flight

One endless flight. It gets faster and the gaps get tighter. The score is points:
one for each metre, plus what he collects and smashes.

He starts with **two hearts**. A hit costs one, and then nothing can hurt him for 2.5 seconds. With
none left he crashes. A rebirth egg adds a heart, up to five. Armor adds more, also to the most he can have. Clones go before hearts.

The place changes every 700 metres: **canyon, forest, cave, snowy mountain**, then the
canyon again. Each has its own land, light, air and river, and rocks and trunks take on its colours.
There is no weather in the cave, but he sees a little less far.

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
| 2,400 | Double trouble | Two dangers in one place, more and more often |

A **close call**, passing something with less than 80 cm to spare, is worth 15 points. Close
calls in a row count more: twice as much for the second, up to five times. A hit ends the row, and so do
three obstacles without a close call. The numbers are `closeCall` and `combo` in `src/config.ts`.

There is always a way through that the steering can reach.

### Stages

From 3,000 points on, the flight itself changes. Each stage keeps what the one before it does:

| Score | Stage | What changes | Points |
| --- | --- | --- | --- |
| 3,000 | Danger zone | Faster, with smaller gaps, less time between them and half as many fireworks and eggs | ×1.5 |
| 7,500 | Moving gaps | Many rocks and trunks slide while he flies towards them. They rest just before he gets there | ×1.5 |
| 10,000 | Night flight | Dark, with a glow around him and more lightning. A lamp helps | ×2 |
| 15,000 | Nightmare | A red night, two eagles at once, three dangers in one place, and he keeps getting faster | ×2 |

The points count for everything, the distance too. In wind that is strong for what he
wears, the gaps are wider again. All of it can be tuned in `STAGES` in `src/config.ts`.

### Bosses

The first one comes at 1,000 points. They come in a random order: each turns up once
before any comes again, and never the same one twice in a row. The next one
comes 900 to 2,200 points after the last has gone, or as much longer as points are worth more. They fly ahead of him,
and every attack leaves a way through. A firework hangs in the air early in each fight.

| Boss | Attacks | How it ends | Points |
| --- | --- | --- | --- |
| Giant eagle | Ten: feathers like daggers, and swoops aimed at where he just was. For the last four it is the **Storm Eagle**: dark clouds, and gusts that push him. Ramming it with a firework ends the fight at once. In the nightmare two come together | It gives up | 450, for two 900 |
| Dragon | Five times eight fires at once | An avalanche buries it | 400 |
| Medusa | Five volleys of snakes. Each time her look turns him to stone for 0.2 seconds | She is pulled back to hell | 400 |
| Alien invasion | Three saucers, five attacks: shots, and rays that burn the river | They flee | 400 |
| Yeti | Throws yetimites, its young, five times | Its ice tips over | 350 |
| Zeus | Five times, at random: lightning that strikes the river, or bolts he throws | His own lightning hits him | 450 |
| Poseidon | Five times, in turn: whales of water leap out of the river, or the water bursts. Ripples show where | A giant whale swallows him | 450 |
| Raft nomads | Throw five nets at once to catch him, five times | Their raft falls apart | 350 |
| Goblin airship | Six: rows of bombs that fall from above. Every third time it comes close: ram the balloon with a firework | The balloon pops | 400 |
| Piranha King | Six: leaps out of the river. His shadow shows where | A firework in his teeth | 400 |
| Bat Swarm Queen | Six: swarms, in a dark that she makes herself. A firework lights it up for five seconds | The light is too much for her | 450 |
| Warp Witch | Eight: hexes that come out of portals. Nothing hurts her but her own shots: fly through a purple ring, and the next one goes back | She is lost in her own portal | 600 |
| Rival Inventor | Eight, with metal wings. He copies the power the player took last. The first time he comes is after 8,000 points | His wings fall off | 800 |

That is how they start. From 3,000 points on, every stage makes them worse:

| Stage | Extra attacks | They throw | Rest between attacks | Aim at where he just was | Furious at the end |
| --- | --- | --- | --- | --- | --- |
| Start | none | as in the table above | normal | only the eagle | never |
| Danger zone | 4 | 20% more | 60% | 40% of attacks | last 2 attacks |
| Moving gaps | 6 | 30% more | 45% | 55% | last 3 |
| Night flight | 9 | 40% more | 30% | 70% | last 4 |
| Nightmare | 12 | 55% more | 15% | 85% | last 5 |

A furious boss is called out, turns the counter red and throws even more. The aliens, Zeus and Poseidon
then do both of their attacks at once. A fight lasts about 11 seconds at the start and 18 in the nightmare.
Every attack still leaves a way through, there is a firework every six attacks, and a longer fight pays
as much more as it is longer. In later stages these points are multiplied too. It can all be tuned in
`bosses` and in the `rage` of each stage in `src/config.ts`.

**Hitting back.** Half a second before every attack the boss flashes and its name turns red. Then it can't be hit. Between two attacks it
has to catch its breath: its name turns green, and it can be hit. A firework, the sword, an egg bomb and most other weapons make it lose two attacks; what is used too early
waits for the right moment. Now and then a purple **ring** hangs in the air: through it, the next attack goes back to the boss.

**Boss Rush.** All 13 bosses, one after another, in a random order, with five hearts. Only the time counts, and it has a leaderboard of its own for
who beats them all. `rush` in `src/config.ts` decides how hard they are.

**Three gates.** After every boss he flies through one of three gates, and time slows down while he picks.
What is in it lasts for the rest of the flight and adds up: a heart, more for each coin, a magnet that never
stops, two fireworks, two swords, two shields, more eggs, or a smaller chicken. They are in
`src/flight/gifts.ts`, and their numbers in `gates` in `src/config.ts`.

### Warp portals

Now and then **two portals** open, one on each side of his way: a safe one with a green sign and a risky one with a red sign. The sign also
gives a hint of what is inside. Flying through one is a choice, a little off the safe line. The first pair comes after a few hundred metres.

| World | What waits there |
| --- | --- |
| Underworld | Teeth of rock, eruptions of lava, ghosts, and demons who throw burning skulls |
| Olympus | Marble columns, angels with swords, archers with arrows of light, lightning |
| Outer space | Glowing asteroids, aliens who shoot, meteors. Hardly any gravity: each push carries him far |
| The machine | A great turning cogwheel to fly through, pistons, loose red cogwheels, workers who throw wrenches |
| Giant Kitchen | Knives, spoons, steam, and a frying pan |
| Palengke | Stalls, hanging fish, umbrellas in the wind, vendors who throw slippers |
| EDSA Traffic | Jeepneys and buses, cones, concrete. Their horns push him |
| Sky Fiesta | Strings of flags, fireworks, bamboo, lechon balloons |
| Dream Nest | His childhood drawings: crayons, paper planes, doodles, pencils. A page of his notebook hides there |

| Special portal | What it does |
| --- | --- |
| Gold (safe) | Ten seconds of coins, and nothing in the way |
| Red | An ambush by a boss with four attacks. Beating it always gives a **rare part** |
| Mirror | Left is right, and everything counts double |
| Upside-down | He falls up |
| Time | The last ten seconds again, with his own ghosts in the way |
| Glitch | Very rare: the secret level, a mix of all worlds |

After 10 to 20 seconds a blue portal brings him back to the place he left, for 200 points or more, with a second in which nothing can hurt him
and nothing in the next 45 metres. The weather, the bosses and the stages wait meanwhile, but the metres count. What is dangerous never looks
like the scenery. The label under the points says where he is and for how long.

- **Warp chain.** Three portals in a row without a hit: everything counts three times, until he is hit or for 30 seconds.
- **Send enemies through.** In a boss fight the portal gun catches the next attack, and it comes out at the boss.
- **Rare parts.** Phoenix feather, storm rivets, moon silk, swift spring and sun crystal. Each is a small help without a bad side. One at a time,
  under Rare in the workshop. Who has them all gets 100 coins.
- **His notebook.** Six pages he wrote as a chick, to read under More. The last one brings 500 coins.

The rules are in `src/flight/portals.ts` and `realms.ts`, the numbers in `warp` in `src/config.ts`, and the drawing in `src/world/realms.ts` and
`worlds.ts` (places), `beings.ts` and `locals.ts` (who lives there) and `portal.ts`. A world is only built when a portal to it comes in sight.

## In the air

| Pickup | What it does | Points |
| --- | --- | --- |
| Coin | Comes in trails of five that usually show the safe way | 10 each |
| Wind gush | Throws him towards the next opening, a little faster | 20 |
| Firework | He starts with one and can carry three. Lit, it makes him much faster for 2.2 seconds, and he smashes through everything while the sparks last | 25 for each smash |
| Golden egg to carry | 12 seconds without a hit bring a big bonus | 400 |
| Page | Only in the dream nest: a page of his notebook | 100 |

A **power** comes every 15 to 20 seconds, and always right before a boss. Each has its own colour, shape and sound, and its picture blinks in the last
second before it ends.

| Kind | Powers |
| --- | --- |
| Attack | **Egg bomb** clears what is below. **Sili breath**: three seconds of fire. **Boomerang feather** hits on the way out and back. **Tilaok**: a crow that stuns everything alive. **Sword** slices everything in 200 metres. **Corn cannon** shoots animals by itself. **Push all** |
| Defence | **Eggshell shield** takes one hit, and its pieces hit what is near. **Shield** for 8 seconds. **Decoy chick** that enemies chase. **Second hatch**: he comes back after a crash, once in a flight. **Rebirth**: one more heart. **Clones** |
| Movement | **Slow-mo goggles** for 3 seconds. **Spring boots** bounce off heads, each bounce worth more. **Tiny chick**. **Grappling hook**: a swing with a burst of speed. **Portal gun**: skips the next 95 metres |
| Score | **Coin magnet**. **Golden egg**. **Double points**. **Fiesta**: enemies turn into coins for 5 seconds |
| Risky | **Mystery balut**: a random power, or he is dizzy or heavy for 4 seconds. **Overheated rocket**: very fast, but it explodes if he doesn't let go in 3.2 seconds |
| At night | **Lantern** |

He holds up to three things for the round button. How often each comes is `powerShares` in `src/config.ts`, next to all other numbers.

## Missions

He has three small goals at a time, such as "Collect 20 coins" or "Fly 300 m in one
flight". They show for three seconds at the start of a flight, small and at the edge, on the pause screen and on the
Missions screen. A finished one pays 25 to 100 coins, rising by 5 each time, and a new one takes its place. In flight only a small badge under the hearts tells, for
two seconds, so nothing covers his way; the score screen names what he finished. Each kind gets
harder every time. All but the flight distance add up over several flights. They pay coins, not
points, so the leaderboard stays fair.

## Shop

Coins he collects are kept, and buy **looks**: hats, feather colours and
firework trails, for 300 to 15,000 coins. A good flight brings about 100, so the dearest
take a lot of flying. Some feathers have a pattern: spots, stripes, lava, stars or a rainbow. Everything can be tried on first. Looks never change how he flies, and all equipment
stays free. Missions, coins and looks are saved in the browser only.

## Sound

The music is from OpenGameArt and FreePD, the coins are from OpenGameArt, and the hen is
from Freesound. Their licence is CC0: free to use, also commercially, without credit. FreePD
has closed, so its tracks come from a copy on the Internet Archive.

| File in `src/sound` | Made from |
| --- | --- |
| `tracks/chest-of-adventure.mp3` | [Chest of Adventure](https://opengameart.org/content/chest-of-adventure) by Eldritch Grim |
| `tracks/nomadic-sunset.mp3` | Nomadic Sunset, from [FreePD music](https://archive.org/details/abook-music-freepd-cc0) |
| `tracks/bamboo-blitz.mp3` | [Bamboo Blitz](https://opengameart.org/content/bamboo-blitz) by Tsorthan Grove |
| `tracks/treasure-hunter.mp3` | [Treasure Hunter](https://opengameart.org/content/treasure-hunter) by TAD |
| `tracks/chase.mp3` | [Chase!](https://opengameart.org/content/chase) by Wolfgang_ |
| `tracks/epic-boss.mp3` | Epic Boss Battle, from [Boss Battle Music](https://opengameart.org/content/boss-battle-music) by Juhani Junkala |
| `tracks/determined-pursuit.mp3` | [Determined Pursuit](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop) by Emma_MA |
| `tracks/heavy-boss.mp3` | [Heavy Boss Battle 1](https://opengameart.org/content/heavy-boss-battle-1) by MintoDog |
| `tracks/metal-boss.mp3` | The loop of [Boss Battle #9](https://opengameart.org/content/boss-battle-9-metal) by nene |
| `tracks/cosmic-priest.mp3` | Version 9 of [Cosmic Priest](https://opengameart.org/content/cosmic-priest) by Centurion_of_war |
| `tracks/fast-fight.mp3` | [Fast fight / battle music (looped)](https://opengameart.org/content/fast-fight-battle-music-looped) by Ville Nousiainen and XCVG |
| `coin.wav` | [Coin Drop](https://opengameart.org/content/coin-drop) by Vinrax |
| `coins.wav` | [Purchasing Sound Effect](https://opengameart.org/content/purchasing-sound-effect) by Spring Spring |
| `hen.wav` | Six clucks and four squawks cut from the MP3 of [Chicken Alarm Call](https://freesound.org/people/Rudmer_Rotteveel/sounds/316921/) by Rudmer_Rotteveel |

The music changes for every flight: the **Mix** plays all tracks in a random order, never
the same one twice in a row. The next one loads while the score is shown, so it is ready at
take-off. On the Music screen the player can pick one track to keep instead. Each is cut to
loop, and is only downloaded when it is its turn. The list, the loops and the names are in
`tracks.ts`.

All of it is action and adventure: nothing slow or dreamy, he is flying for his life. War drums join
the music from the start, louder in each stage. The game makes them itself
(`drums.ts`) to fit the beat of the track, which is measured in `tracks.ts`. Tracks without a
steady beat, or with strong drums of their own, stay without. While a boss attacks, Epic Boss Battle,
Determined Pursuit or Fast Fight plays instead, in turn. Each world behind a portal has music of its own
(`REALM_TRACKS`), which gets ready while the portal is in sight and is never the track that plays already.
After a boss or a world, the music of the flight comes back.

The music is low and muffled on the menus, opens up in flight, and sinks away after a
crash. A coin is a recording with the ring of metal added, higher for each coin in a
row. Every power has rising notes, then a sound of its own. These and the other
sound effects are made by the game itself, in `effects.ts`.

The chicken's clucks and squawks are a real hen (`hen.ts`), mixed in a new order and pitch each
time. The game makes only his crowing itself (`call` in `synth.ts`), and his whole voice until
the recording has loaded. He clucks to himself on the menus and
in flight, squawks as he takes off, panics when a boss comes, cries out when he
crashes, and crows for a new best, a beaten boss and the ending.

## Equipment

Wings, engines, tails and headgear are **free and open from the start**. Every item has a good side and a bad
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

**Upgrades.** Coins make an item better, up to level 5: 250, 600, 1,400 and 3,000 coins. Each level makes the good side 10% stronger and the bad side
15% milder.

**Armor** costs coins and adds hearts, but it is heavy: a padded vest (600 coins), an iron plate (more) and dragon scales (9,000). Upgrades make it lighter, and add a heart
at the last level.

The daily flight uses no levels and no armor, so it stays the same for everyone.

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

## Daily flight

One course a day, with the same weather and the same equipment for everyone, and a leaderboard of its own.
A new day begins at midnight in the Philippines. The dangers come by the number of obstacles he has passed,
not by his points, so everyone meets the same ones. Only what is in the gates depends on what he took before.
The best daily flight is kept apart from the best normal one. It is in `src/flight/daily.ts`.

## Sharing

The Share button on the crash picture makes one picture of the snapshot, the joke, the points and "Can you
beat me?", with the address of the game. A phone opens its own share menu. A computer saves the picture and
copies the words to post with it. It is in `src/share.ts`.

## Beat My Flight

"Race a friend" on the score screen makes a link. Who opens it flies the same course, with the same powers, portals, weather and equipment, next to a pale blue
ghost of the flight. Whoever gets more points wins. No account is needed, and the friend can send their own flight back.

The link holds the seed of the course, its tape (which dangers came at which obstacle) and where the chicken was every 0.4 seconds. It is kept in Supabase for 90 days, ten
for each player. Without the database the whole flight goes into the link itself, which is longer. A race never counts for a leaderboard, because its course can be
practised. It is in `src/race.ts` and `src/world/ghost.ts`.

## Leaderboard

The 20 flights with the most points, with nickname, wings and distance. One row per player, holding their
best. No account: the first time, saving asks for a nickname. From then on every flight saves itself, and the
score screen only says which place it is. If that fails, a button tries again. Under More, or with the name on the
leaderboard, **Profile** changes the nickname, also on the leaderboard itself.

## Losing

Without hearts, clones or a second hatch, one more hit ends the flight and the wings fly apart.

## Slow phones

The game watches how fast its pictures come. Below 45 a second it draws fewer pixels, and then no shadows, until it is smooth (`src/world/quality.ts`).

## Developer menu

With `npm run dev` a small tab at the left edge starts any boss, power or portal. It is not in the online game (`src/dev.ts`).

## Build order

1. **3D prototype with the story.** Built. The question to answer: *is flying
   him fun?*
2. **Workshop, weather and leaderboard.** Built. The leaderboard needs its Supabase
   project before others can use it.
3. **Coins, fireworks, power-ups, birds and bats.** Built.
4. **Missions, pause, the bosses, four places, the shop and the ending.** Built.
5. **Wing damage**, and a more detailed chicken made in Blender if the
   one drawn by code is not enough.
6. **Launch.** Web first, then Android and iOS.

**Waiting until people play it:** ads and extra characters.

## Still open

- The final name
