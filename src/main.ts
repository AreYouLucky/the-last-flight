import * as THREE from 'three';
import './style.css';
import { BoardScreen } from './board-screen.ts';
import { STANDING_HEIGHT, TUNING } from './config.ts';
import { dailyFlight, kitOf, today } from './flight/daily.ts';
import { FIRST_KIT, type Kit } from './flight/equipment.ts';
import { BOSS_NAMES } from './flight/bosses.ts';
import type { Cause } from './flight/deaths.ts';
import { Flight, type Happening } from './flight/flight.ts';
import { CARRIED, isPower } from './flight/pickups.ts';
import { type Looks, Wardrobe, wareIn } from './flight/looks.ts';
import { Missions, missionText } from './flight/missions.ts';
import { MusicScreen } from './music-screen.ts';
import { ProfileScreen } from './profile-screen.ts';
import {
  beenHome, knowsSteering, loadBest, loadDaily, loadKit, loadMissions, loadSensitivity, loadSteering, loadTrack, loadVolumes, loadWardrobe, markHome, markSteering,
  markStorySeen, saveBest, saveDaily, saveKit, saveMissions, saveSensitivity, saveSound, saveSteering, saveTrack, saveVolumes, saveWardrobe, soundOn, storySeen,
} from './saves.ts';
import { share } from './share.ts';
import { ShopScreen } from './shop-screen.ts';
import { Sound } from './sound/sound.ts';
import { trackCalled } from './sound/tracks.ts';
import { SteeringScreen } from './steering-screen.ts';
import { hintFor, type Steering } from './steering.ts';
import { Story, standAtCliff, titleCamera } from './story.ts';
import { Controls, type Screen, ui } from './ui.ts';
import { GIFT_COLORS } from './world/gates.ts';
import { HOME_COLOR, REALM_COLORS } from './world/portal.ts';
import { BANG, FEATHERS, GLITTER, LEAVES, PLUMES, POPCORN, RUBBLE, SPARKS, SPLASH, SPLINTERS, TIMBER, stars } from './world/particles.ts';
import { POWER_COLORS } from './world/pickups.ts';
import { Portrait } from './world/portrait.ts';
import { WorkshopScreen } from './workshop-screen.ts';
import { damp } from './world/shapes.ts';
import { Stage } from './world/stage.ts';

/** After a long pause, such as a hidden tab, carry on from here instead of leaping ahead. */
const LONGEST_FRAME = 0.1;
/** Seconds the crash plays before the score appears. */
const CRASH_SECONDS = 1.1;
/** Seconds to get ready after a pause. */
const COUNTDOWN = 3;
const CRIES = { bird: 'caw', bat: 'squeak', blaze: 'blaze', piranha: 'splash', arrow: 'twang', feather: 'volley', eagle: 'screech', fireball: 'breath', snake: 'hiss', laser: 'zap', yetimite: 'growl', spark: 'strike', whale: 'whale', net: 'cast',
  ghost: 'wail', skull: 'breath', angel: 'choir', light: 'twang', asteroid: 'meteor', meteor: 'meteor', saucer: 'saucer', beam: 'zap', cog: 'clank', wrench: 'cast' } as const;
/** What he hears first in each world. */
const REALM_CRIES = { underworld: 'wail', olympus: 'choir', space: 'saucer', machine: 'clank' } as const;
/** How strongly the drums join the music in each stage. */
const DRIVE = [0.5, 0.65, 0.8, 0.9, 1];
/** What each boss sounds like when it comes, and when it is beaten. */
const BOSS_CRIES = { eagle: 'screech', dragon: 'roar', medusa: 'hiss', aliens: 'saucer', yeti: 'growl', zeus: 'thunder', poseidon: 'surge', nomads: 'horn' } as const;
const BOSS_ENDS = { eagle: 'screech', dragon: 'avalanche', medusa: 'pit', aliens: 'saucer', yeti: 'splash', zeus: 'strike', poseidon: 'whale', nomads: 'splash' } as const;
/** Presses are ignored this long after the score appears, so steering taps don't skip it. */
const RESTART_DELAY = 0.25;

ui.setup();
const stage = new Stage(ui.canvas);
const { chicken } = stage;
const volumes = loadVolumes();
const sound = new Sound(soundOn(), trackCalled(loadTrack()), volumes);
const from = new THREE.Vector3();
const target = new THREE.Vector3();
const spot = new THREE.Vector3();

let screen: Screen = 'title';
/** Seconds since this screen appeared. */
let time = 0;
let best = loadBest();
let story: Story | null = null;
let kit = loadKit();
const wardrobe = new Wardrobe(loadWardrobe());
const missions = new Missions(loadMissions());
let flight = new Flight(kit);
/** The day of the daily flight he is on, or null for a normal one. */
let day: string | null = null;
/** True while the ending interrupts a flight, which then goes on. */
let flightWaits = false;
/** Seconds until he says something again. */
let cluckDue = 3;
/** The colours of his fireworks, and of the sparks behind him. */
let bang = BANG;
let trail = BANG;
let fallSpeed = 0;
let lookX = 0;
let lookY = 0;
let particlesDue = 0;
let isBest = false;
/** The missions he finished in this flight. */
let completed: string[] = [];
/** Made for the first crash. */
let portrait: Portrait | null = null;
/** How many times his wings have beaten. */
let beats = 0;

function show(next: Screen): void {
  screen = next;
  time = 0;
  ui.show(next);
}

/** His own equipment, or what everyone wears in the daily flight. */
const worn = (): Kit => (day ? kitOf(day) : kit);

/** Dresses him, and gives his fireworks their colours. */
function dress(looks: Looks = wardrobe.looks): void {
  chicken.wear(worn(), looks);
  const { colors } = wareIn('trail', looks.trail);
  const shades = [...colors, ...BANG.slice(colors.length).map(({ color }) => color)];
  bang = shades.map((color) => ({ ...BANG[0], color, count: Math.round((BANG[0].count * BANG.length) / shades.length) }));
  trail = bang.slice(0, colors.length).map((burst) => ({ ...burst, count: 1, speed: 2.5, size: 0.17, life: 0.5, gravity: 1 }));
}

function startStory(): void {
  // The story is about the first pair he built.
  chicken.wear(FIRST_KIT);
  story = new Story(stage, (name) => sound.play(name));
  ui.caption(story.caption);
  show('story');
}

function showTitle(): void {
  story = null;
  flightWaits = false;
  day = null;
  markStorySeen();
  dress();
  standAtCliff(stage);
  chicken.pose.fold = 0;
  show('title');
}

/** The birds he looked up to come to fly with him. */
function startEnding(): void {
  dress();
  story = new Story(stage, (name) => sound.play(name), 'ending');
  ui.caption(story.caption);
  show('ending');
}

/** Back to the title, or to the flight it came from. */
function leaveEnding(): void {
  markHome();
  ui.endingSeen(true);
  if (!flightWaits) {
    showTitle();
    return;
  }
  flightWaits = false;
  story = null;
  stage.shift(0, 0);
  // Whoever was in the last scene isn't in the flight.
  stage.hideBosses();
  stage.shield(0, 1);
  stage.particles.clear();
  chicken.reset();
  chicken.equipped = true;
  stage.flock.group.visible = false;
  chicken.root.position.set(flight.x, flight.y, 0);
  aim(0);
  stage.camera.position.copy(from);
  stage.camera.lookAt(target);
  getReady();
}

function enterWorkshop(): void {
  day = null;
  dress();
  standAtCliff(stage);
  stage.indoors = true;
  stage.workshop.wings.group.visible = false;
  chicken.pose.fold = 0;
}

function showWorkshop(): void {
  enterWorkshop();
  show('workshop');
}

function showShop(): void {
  enterWorkshop();
  show('shop');
  shop.open();
}

function showMissions(): void {
  ui.missions(missions);
  show('missions');
}

function changeKit(picked: Kit): void {
  kit = picked;
  saveKit(kit);
  dress();
}

function showBoard(daily = day !== null): void {
  if (screen !== 'title') showTitle();
  show('board');
  void board.open(daily);
}

/** Wakes up the motion sensor if he is steered with it. Runs from the tap that starts the flight. */
function steer(): void {
  controls.level();
  void controls.use(steering).then((problem) => {
    if (problem && (screen === 'flying' || screen === 'ready')) ui.alert('No tilt here: swipe to steer');
  });
}

/** Takes off: on the daily flight of `today`, or on a new course. */
function startFlight(on: string | null = null): void {
  day = on;
  standAtCliff(stage);
  if (screen === 'over') titleCamera(stage, 0);
  dress();
  flight = day ? dailyFlight(day) : new Flight(kit);
  missions.start();
  completed = [];
  for (const clone of stage.clones) {
    clone.wear(worn(), wardrobe.looks);
    clone.fade();
  }
  lookX = flight.x;
  lookY = flight.y + 0.5;
  ui.score(flight);
  // A press on Space should now light a firework, not the button that started this.
  (document.activeElement as HTMLElement | null)?.blur();
  sound.play('jump');
  cluckDue = 2.5;
  ui.missions(missions);
  show('flying');
  steer();
  ui.takeOff(best === 0 || (touchscreen && !knowsSteering(steering)) ? hintFor(steering) : '');
  markSteering(steering);
}

function pause(): void {
  if (screen !== 'flying' && screen !== 'ready') return;
  saveMissions(missions.state);
  ui.missions(missions);
  ui.clearTakeOff();
  show('paused');
  ui.settings(false);
}

/** Three, two, one, so he doesn't fly on before your fingers are back. */
function getReady(): void {
  (document.activeElement as HTMLElement | null)?.blur();
  ui.score(flight);
  ui.clearTakeOff();
  steer();
  show('ready');
}

/** The end of a flight: counts his points and coins. */
function settle(): void {
  let most = day ? loadDaily(day) : best;
  isBest = flight.points > most;
  if (isBest) {
    most = flight.points;
    if (day) saveDaily(day, most);
    else {
      best = most;
      saveBest(best);
    }
  }
  wardrobe.coins += flight.coins;
  saveWardrobe(wardrobe.state);
  saveMissions(missions.state);
  ui.earned(flight.coins, wardrobe.coins, completed);
  ui.result(flight, most, isBest);
  sound.flightOver();
  board.offer({ points: flight.points, metres: flight.metres, seconds: flight.time, kit: worn(), day });
}

/** Ends the flight from the pause screen, without a crash. */
function stopHere(): void {
  settle();
  show('over');
}

function takePicture(cause: Cause): void {
  portrait ??= new Portrait();
  portrait.take(cause, stage.renderer, ui.picture, worn(), wardrobe.looks);
}

function crash(): void {
  fallSpeed = 4;
  stage.particles.burst(chicken.root.position, FEATHERS);
  stage.particles.burst(chicken.root.position, SPLINTERS);
  chicken.rockets.visible = false;
  stage.showClones(0, 0);
  stage.power();
  stage.shield(0, 1);
  flight.cobs.length = 0;
  sound.play('crash');
  if (flight.cause) takePicture(flight.cause);
  settle();
  show('crashed');
}

/** Plays the sound of what just happened. */
function hear({ kind, obstacle, times = 1 }: Happening): void {
  if (kind === 'coin') sound.coin();
  else if (kind === 'close') sound.play((['close', 'close2', 'close3', 'close4', 'close5'] as const)[times - 1]);
  else if (kind === 'wound') {
    sound.play('wound');
    if (flight.boss) sound.play(BOSS_CRIES[flight.boss.kind]);
  }
  else if (kind === 'debut') {
    sound.play(obstacle?.goblins.length ? 'cackle' : 'alarm');
    if (obstacle?.boss) for (const name of ['impact', BOSS_CRIES[obstacle.boss.kind], 'panic'] as const) sound.play(name);
  }
  else if (kind === 'weather') sound.play('gale');
  else if (kind === 'stage') for (const name of ['alarm', 'thunder'] as const) sound.play(name);
  else if (kind !== 'strike') sound.play(kind);
  // Something noisy is coming up.
  else {
    if (obstacle?.bars[0]?.look === 'bolt') sound.play('strike');
    if (obstacle?.bars[0]?.look === 'ray') sound.play('zap');
    if (['geyser', 'lava'].includes(obstacle?.bars[0]?.look ?? '')) sound.play('surge');
    if (obstacle?.flyers[0]) sound.play(CRIES[obstacle.flyers[0].look]);
  }
}

/** Shows what just happened: sparkles, bangs and flying rubble. */
function celebrate(news: Happening): void {
  const { particles } = stage;
  spot.set(news.x, news.y, -news.ahead);
  ui.gain(news);
  hear(news);
  if (news.kind === 'coin') particles.burst(spot, SPARKS);
  const { kind } = news;
  if (kind === 'pop') particles.burst(spot, POPCORN);
  if (isPower(kind) || kind === 'firework') {
    stage.empower(POWER_COLORS[kind]);
    particles.burst(spot, stars(POWER_COLORS[kind]));
    particles.burst(spot, GLITTER);
  }
  if (news.kind === 'fire') for (const burst of bang) particles.burst(spot, burst);
  if (kind === 'push') stage.startWave();
  if (kind === 'slash') {
    stage.slash();
    stage.empower(POWER_COLORS.sword);
  }
  if (kind === 'guard') stage.empower(POWER_COLORS.shield);
  if (kind === 'wound') {
    // A big bang, because it is far away.
    for (let i = 0; i < 4; i++) for (const burst of bang) particles.burst(spot, { ...burst, size: burst.size * 2.2, speed: burst.speed * 1.6 });
    const hit = flight.boss?.kind ?? flight.beaten;
    if (hit) stage.flinch(hit);
    stage.weather.flashNow(0.35);
  }
  // The label under the points says where he is, so nothing covers the middle of the screen.
  if (kind === 'portal') ui.alert(news.note ?? '', true);
  if (kind === 'warp' || kind === 'back') {
    const { warp } = flight;
    ui.flash(warp ? REALM_COLORS[warp.realm] : HOME_COLOR);
    ui.alert('', true);
    stage.empower(warp ? REALM_COLORS[warp.realm] : HOME_COLOR);
    // Whoever was after him stays behind.
    stage.hideBosses();
    particles.clear();
    if (warp) sound.play(REALM_CRIES[warp.realm]);
  }
  if (kind === 'gift' && news.obstacle?.gates) {
    ui.gift(news.note ?? '');
    stage.empower(GIFT_COLORS[news.obstacle.gates[news.obstacle.taken ?? 1]]);
    particles.burst(spot, GLITTER);
    for (const burst of bang) particles.burst(spot, burst, 10);
  }
  if (news.kind === 'strike' && news.obstacle?.bars[0]?.look === 'bolt') stage.weather.flashNow(0.7);
  if (news.kind === 'strike') {
    for (const { look, x } of news.obstacle?.flyers ?? []) if (look === 'piranha') particles.burst(spot.set(x, 0.3, -news.ahead), SPLASH);
  }
  if (news.kind === 'debut') ui.alert(news.note ?? '');
  if (kind === 'stage') {
    ui.alert(news.note ?? '');
    stage.weather.flashNow(0.7);
  }
  if (news.kind === 'weather') ui.weather(flight.conditions.sky);
  if (kind === 'place') ui.alert(news.note ?? '', true);
  if (kind === 'won' || kind === 'home') {
    ui.alert(kind === 'won' && flight.beaten ? BOSS_NAMES[flight.beaten].beaten : 'He flies with the birds!', true);
    if (kind === 'won' && flight.beaten) sound.play(BOSS_ENDS[flight.beaten]);
    spot.z -= 8;
    for (const burst of bang) particles.burst(spot, burst);
    stage.empower(0xffd447);
  }
  if (news.kind === 'close') particles.burst(spot, GLITTER);
  if (news.kind === 'swap') {
    particles.burst(spot, FEATHERS);
    particles.burst(spot, SPLINTERS);
    particles.burst(spot, BANG[3]);
  }
  if (news.kind === 'hurt') {
    // He loses a heart and some feathers, and flies on.
    particles.burst(spot, FEATHERS);
    particles.burst(spot, BANG[0]);
    particles.burst(spot, BANG[1]);
  }
  if ((news.kind === 'smash' || news.kind === 'hurt') && news.obstacle) {
    const { bars, flyers } = news.obstacle;
    const animals = flyers.length > 0 && !NO_FEATHERS.includes(flyers[0].look);
    const shards = animals ? PLUMES : ROCKS.includes(bars[0]?.look ?? flyers[0]?.look) ? RUBBLE : bars[0]?.look === 'bolt' ? BANG[3] : TIMBER;
    spot.z -= 4;
    particles.burst(spot, shards, 14);
    if (bars[0]?.look === 'branch') particles.burst(spot, LEAVES, 14);
    particles.burst(spot, BANG[1], 14);
  }
}

/** What doesn't lose feathers when it breaks, and what breaks into rubble. */
const NO_FEATHERS: string[] = ['blaze', 'asteroid', 'meteor', 'saucer', 'cog', 'wrench', 'skull'];
const ROCKS: string[] = ['rock', 'fang', 'column', 'asteroid', 'meteor'];

/** The screens he can take off from. */
const FROM_MENU: Screen[] = ['title', 'workshop', 'board', 'music', 'steering', 'shop', 'missions', 'more', 'profile'];

/** Space, Enter, or a press on a Fly button. */
function confirm(): void {
  if (screen === 'story') story?.next();
  else if (screen === 'flying') flight.fire();
  else if (screen === 'ending') story?.next();
  else if (screen === 'paused') getReady();
  else if (FROM_MENU.includes(screen)) startFlight(screen === 'board' && board.daily ? today() : null);
  // Another try at the same kind of flight.
  else if (screen === 'over' && time >= RESTART_DELAY) startFlight(day && today());
}

const controls = new Controls(() => {
  if (screen === 'title') startFlight();
}, confirm);
const board = new BoardScreen();
const profile = new ProfileScreen((name) => board.rename(name, kit));

const touchscreen = navigator.maxTouchPoints > 0;
document.documentElement.toggleAttribute('data-touch', touchscreen);
/** Computers keep the buttons on the screen, for the mouse. */
let steering: Steering = loadSteering() ?? (touchscreen && matchMedia('(pointer: coarse)').matches ? 'follow' : 'buttons');
ui.app.dataset.steering = steering;
new SteeringScreen(steering, (chosen) => {
  steering = chosen;
  saveSteering(chosen);
  return controls.use(chosen);
}, loadSensitivity(), (sensitivity) => {
  controls.sensitivity = sensitivity;
  saveSensitivity(sensitivity);
});
controls.sensitivity = loadSensitivity();
new WorkshopScreen(kit, changeKit);
const shop = new ShopScreen(wardrobe, dress, (bought) => {
  saveWardrobe(wardrobe.state);
  sound.play(bought ? 'buy' : 'cluck');
});
new MusicScreen(trackCalled(loadTrack()), (track) => {
  saveTrack(track?.id ?? null);
  return sound.choose(track);
});

/** Works out where the camera should be, behind him. */
function aim(dt: number): void {
  const { camera } = TUNING;
  const above = camera.above * (0.6 + 0.4 * stage.stepBack);
  from.set(flight.x * 0.86, flight.y * 0.86 + 1.1 + above * 0.55, camera.behind * stage.stepBack);
  lookX = damp(lookX, flight.x * 0.92, camera.follow, dt);
  lookY = damp(lookY, flight.y * 0.9 + 0.7, camera.follow, dt);
  target.set(lookX, lookY, -9);
}

/** He clucks to himself now and then. */
function chatter(dt: number): void {
  cluckDue -= dt;
  if (cluckDue > 0) return;
  cluckDue = 4 + Math.random() * 6;
  if (screen !== 'flying' || !flight.boss) sound.play('cluck');
}

function fly(dt: number): void {
  const { sideSpeed, climbSpeed } = flight.handling;
  const direction = controls.steer(flight);
  flight.step(dt, direction);

  const { root, body, pose } = chicken;
  root.position.set(flight.x, flight.y, 0);
  // Slides from the take-off spot to his place in front of the camera.
  root.position.z = Math.max(0, -flight.at);
  stage.at = Math.max(0, flight.at);
  stage.conditions = flight.conditions;

  const sideways = flight.vx / sideSpeed;
  const climbing = flight.vy / climbSpeed;
  body.rotation.set(
    damp(body.rotation.x, climbing * 0.5 - 0.06, 10, dt),
    damp(body.rotation.y, -sideways * 0.22, 10, dt),
    damp(body.rotation.z, -sideways * 0.72, 10, dt),
  );
  // His head stays level and looks where he is going.
  chicken.head.rotation.set(-climbing * 0.2, -sideways * 0.35, sideways * 0.4);
  // Tiny movements of a finger or phone don't count.
  const rising = direction.y > 0.15;
  pose.fold = direction.y < -0.15 ? 0.45 : 0;
  pose.strength = rising ? 0.62 : 0.16;
  pose.flap = rising ? 17 : 5;
  const beat = Math.floor(chicken.beat / (Math.PI * 2));
  if (beat !== beats && rising) sound.play('flap');
  beats = beat;
  // Tipped so the canvas shows from behind.
  pose.twist = 0.5 - climbing * 0.25;
  pose.tuck = 1;

  const news = flight.news();
  news.forEach(celebrate);
  if (news.some(({ kind }) => kind === 'gush' || kind === 'swap')) controls.carried();
  for (const { mission, reward } of missions.follow(flight, news)) {
    wardrobe.coins += reward;
    saveWardrobe(wardrobe.state);
    saveMissions(missions.state);
    ui.finished(mission, reward);
    completed.push(missionText(mission));
    sound.play('mission');
  }
  const boosting = flight.boost > 0;
  chicken.rockets.visible = boosting;
  if (boosting) {
    pose.fold = 0.35;
    pose.strength = 0.12;
  }
  // The sparks last for as long as nothing can hurt him. His shield shows it by itself.
  if (flight.safe > 0 && flight.shield === 0) {
    particlesDue += dt * (boosting ? 60 : 30);
    for (; particlesDue >= 1; particlesDue -= 1) {
      stage.particles.burst(spot.set(flight.x + (Math.random() - 0.5) * 0.9, flight.y - 0.15, 1), trail[Math.floor(Math.random() * trail.length)], 12);
    }
  }
  stage.widen(boosting ? 14 : 0, dt);
  // They slide out from him, and back in at the end.
  const { seconds, aside } = TUNING.clone;
  stage.showClones(Math.min(1, flight.clones * 3, (seconds - flight.clones) * 3 + 0.05) * Number(flight.clones > 0), aside, flight.sides);

  stage.power(flight.powers, flight.size);
  stage.shield(flight.shield, TUNING.shield.seconds);

  aim(dt);
  stage.chase(from, target, TUNING.camera.follow, dt);

  ui.score(flight);
  ui.sky(flight.conditions);
  if (flight.crashed) crash();
  else if (news.some(({ kind }) => kind === 'home') && !beenHome()) {
    flightWaits = true;
    startEnding();
  }
}

function tumble(dt: number): void {
  // He stopped by himself: he just glides on.
  if (!flight.crashed) return;
  fallSpeed -= 17 * dt;
  const { root, body } = chicken;
  root.position.y = Math.max(0.2, root.position.y + fallSpeed * dt);
  root.position.z += 3 * dt * Math.max(0, 1 - time);
  body.rotation.x += 7 * dt;
  body.rotation.z += 3 * dt;
  chicken.wings.scatter(Math.min(time, 3));
  if (time >= CRASH_SECONDS && screen === 'crashed') {
    if (isBest) sound.play('best');
    show('over');
  }
}

/** He turns slowly on the spot, so every side of his equipment can be seen. */
function turnAround(): void {
  const { root, pose } = chicken;
  root.position.set(0, STANDING_HEIGHT, 1);
  root.rotation.y = 0.7 + time * 0.45;
  pose.strength = 0.16;
  pose.flap = 3;
  pose.twist = 0.3;

  // The panel covers the right side of a wide screen, or the bottom of a tall one.
  const wide = stage.camera.aspect > 1;
  stage.shift(wide ? 0.2 : 0, wide ? 0 : 0.33);
  target.set(0, 0.95, 1);
  from.set(0, 2.1, wide ? 6.1 : 6.6);
  stage.look(from, target);
}

/** Sparks behind him in the shop, while he tries on their colours. */
function showTrail(dt: number): void {
  chicken.rockets.visible = shop.part === 'trail';
  if (!chicken.rockets.visible) return;
  for (particlesDue += dt * 45; particlesDue >= 1; particlesDue -= 1) {
    const { x, y, z } = chicken.root.position;
    const { y: turned } = chicken.root.rotation;
    spot.set(x + Math.sin(turned) * 1.1, y + 0.1, z + Math.cos(turned) * 1.1);
    stage.particles.burst(spot, trail[Math.floor(Math.random() * trail.length)]);
  }
}

/** Moves the game on by `dt` seconds and draws it. */
function tick(dt: number): void {
  time += dt;
  let wind = 0;
  if (screen === 'ready') {
    const left = Math.ceil(COUNTDOWN - time);
    if (left <= 0) {
      controls.level();
      ui.show('flying');
      screen = 'flying';
    } else if (ui.count(left)) sound.play('count');
  }
  // Nothing moves until he flies on.
  const still = screen === 'paused' || screen === 'ready';
  if (still) dt = 0;

  if (screen === 'story' && story) {
    story.update(dt);
    if (story.done) showTitle();
    else ui.caption(story.caption);
  }
  if (screen === 'ending' && story) {
    wind = 0.7;
    story.update(dt);
    if (story.done) leaveEnding();
    else ui.caption(story.caption);
  }
  if (screen === 'workshop' || screen === 'shop') turnAround();
  if (screen === 'shop') showTrail(dt);
  if (FROM_MENU.includes(screen) || screen === 'flying') chatter(dt);
  if (screen === 'title' || screen === 'board' || screen === 'music' || screen === 'steering' || screen === 'missions' || screen === 'more' || screen === 'profile') {
    titleCamera(stage, time);
    chicken.pose.strength = 0.08;
  } else if (screen === 'flying') {
    wind = Math.min(1.7, flight.speed / TUNING.difficulty.speed.end);
    fly(dt);
  } else if (screen === 'crashed' || screen === 'over') {
    tumble(dt);
  }

  const inFlight = still || screen === 'flying' || screen === 'crashed' || screen === 'over';
  if (inFlight) {
    // After the ending the picture has to go back to where he is.
    stage.at = Math.max(0, flight.at);
    stage.journey = flight.warp;
    stage.show(flight.obstacles, flight.pickups, flight.boss, dt, flight.cobs, flight.gate);
  }
  // The menus and the stories are in the real world.
  else stage.journey = null;
  if (screen !== 'flying') stage.widen(0, dt);
  stage.render(dt, wind);

  const ended = screen === 'crashed' || screen === 'over';
  const mood = ended ? 'sad' : screen === 'flying' || screen === 'ready' || screen === 'ending' ? 'flight' : screen === 'music' ? 'listen' : 'quiet';
  const flying = screen === 'flying';
  const scene = !flying && screen !== 'crashed' ? null : flight.warp?.realm ?? (flight.boss ? 'fight' : null);
  const coming = flying ? flight.pickups.find((pickup) => pickup.portal)?.portal?.realm ?? null : null;
  sound.update(mood, wind, stage.conditions, flying ? DRIVE[flight.stage] : 0, scene, coming);
}

function resize(): void {
  stage.resize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);
resize();
ui.endingSeen(beenHome());
const onClick = (buttons: string, action: () => void) => {
  for (const button of document.querySelectorAll(buttons)) button.addEventListener('click', action);
};
onClick('button:not(#fire, #sword, #shield, #sound, #tracks button)', () => sound.play('click'));
onClick('.fly', confirm);

function switchSound(): void {
  sound.enabled = !sound.enabled;
  saveSound(sound.enabled);
  showSound();
}
/** The sliders in the pause menu. */
const sliders = document.querySelectorAll<HTMLInputElement>('[data-volume]');
function showSound(): void {
  ui.sound.setAttribute('aria-pressed', String(sound.enabled));
  for (const slider of sliders) {
    const name = slider.dataset.volume as keyof typeof volumes;
    // Without sound the main volume is 0. The others keep their place.
    slider.value = String(name === 'all' && !sound.enabled ? 0 : volumes[name]);
    const text = slider.value === '0' ? 'Off' : `${slider.value}0%`;
    slider.ariaValueText = text;
    slider.parentElement!.querySelector('b')!.textContent = text;
  }
}
showSound();
for (const slider of sliders) {
  slider.addEventListener('input', () => {
    const name = slider.dataset.volume as keyof typeof volumes;
    const value = Number(slider.value);
    if (name === 'all' && (value > 0) !== sound.enabled) {
      sound.enabled = value > 0;
      saveSound(sound.enabled);
    }
    if (name !== 'all' || value > 0) volumes[name] = value;
    sound.setVolumes(volumes);
    saveVolumes(volumes);
    showSound();
  });
  // Let go of it, and you hear how loud that is.
  slider.addEventListener('change', () => sound.coin());
}
ui.sound.addEventListener('click', (event) => {
  switchSound();
  // After a tap, Space should fire a firework again, not press this button.
  if (event.detail > 0) ui.sound.blur();
});

// Some browsers can't do this, such as Safari on iPhones. There the button stays hidden.
ui.full.hidden = !document.fullscreenEnabled;
ui.menuFull.hidden = !document.fullscreenEnabled;
/** True while our own button is closing full screen. */
let closingFull = false;

async function switchFull(): Promise<void> {
  if (!document.fullscreenEnabled) return;
  try {
    if (document.fullscreenElement) {
      closingFull = true;
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch {
    closingFull = false; // The browser said no. The game plays on as it was.
  }
}
ui.full.addEventListener('click', (event) => {
  void switchFull();
  if (event.detail > 0) ui.full.blur();
});
document.addEventListener('fullscreenchange', () => {
  const full = document.fullscreenElement !== null;
  ui.full.setAttribute('aria-pressed', String(full));
  ui.menuFull.textContent = full ? 'Leave full screen' : 'Full screen';
  // Escape, or the back button on a phone, closes full screen without telling the game.
  if (!full && !closingFull) pause();
  closingFull = false;
});

window.addEventListener('keydown', (event) => {
  const typing = event.target instanceof HTMLInputElement && event.target.type !== 'range';
  if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat && !typing) {
    if (screen !== 'paused') pause();
    // Escape goes back one step at a time.
    else if (event.code === 'Escape' && ui.settingsOpen) ui.settings(false);
    else getReady();
  }
  if (event.repeat || typing || event.ctrlKey || event.metaKey) return;
  if (screen === 'flying' && event.code === 'KeyQ') flight.use('sword');
  if (screen === 'flying' && event.code === 'KeyE') flight.use('shield');
  if (event.code === 'KeyM') switchSound();
  if (event.code === 'KeyF') void switchFull();
});
stage.weather.onFlash = () => sound.play('thunder');

// On press, not on release: every moment counts.
ui.fire.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  flight.fire();
});
// A click without a pointer comes from the keyboard or a screen reader.
ui.fire.addEventListener('click', (event) => {
  if (event.detail === 0) flight.fire();
});
for (const kind of CARRIED) {
  const button = ui.carried[kind];
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    flight.use(kind);
  });
  button.addEventListener('click', (event) => {
    if (event.detail === 0) flight.use(kind);
  });
}
// Pressed down, not clicked: the phone moves while the thumb lifts.
ui.level.addEventListener('pointerdown', () => controls.level());
ui.level.addEventListener('click', (event) => {
  if (event.detail === 0) controls.level();
  ui.level.blur();
});
onClick('.to-workshop', showWorkshop);
onClick('.to-board', () => showBoard());
onClick('#to-daily', () => showBoard(true));
onClick('#share', () => {
  const [cause, joke] = ['#cause', '#joke'].map((part) => document.querySelector(part)!.textContent ?? '');
  const label = ui.share.lastChild!;
  share({ picture: ui.picture, cause, joke, points: flight.points, daily: flight.daily })
    .then((text) => { label.textContent = text; })
    .catch((error) => console.warn(error));
});
onClick('.to-shop', showShop);
onClick('.to-missions', showMissions);
onClick('#to-ending', startEnding);
onClick('#pause', pause);
onClick('#resume', getReady);
onClick('#to-settings', () => ui.settings(true));
onClick('#settings-back', () => ui.settings(false));
onClick('#menu-full', () => void switchFull());
onClick('#stop', stopHere);
// Someone called, or another tab is open.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
onClick('.to-title', showTitle);
onClick('.to-more', () => show('more'));
onClick('.to-profile', () => {
  const fromBoard = screen === 'board';
  show('profile');
  profile.open(best, wardrobe.coins, fromBoard);
});
onClick('#profile-back', () => (profile.fromBoard ? showBoard(board.daily) : show('more')));
onClick('#to-music', () => show('music'));
onClick('#to-steering', () => show('steering'));
ui.replay.addEventListener('click', startStory);
ui.skip.addEventListener('click', () => (screen === 'ending' ? leaveEnding() : showTitle()));

if (storySeen()) showTitle();
else startStory();

let last = performance.now();
let running = true;
stage.renderer.setAnimationLoop((now: number) => {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, (now - last) / 1000));
  last = now;
  if (running) tick(dt);
});

// For checking the game from the browser console during development.
if (import.meta.env.DEV) {
  Object.assign(window, {
    game: {
      stage, sound, tick, changeKit, startStory, startEnding, showTitle, takePicture, missions, wardrobe,
      pause: (paused: boolean) => { running = !paused; },
      get screen() { return screen; },
      get flight() { return flight; },
      get story() { return story; },
    },
  });
}
