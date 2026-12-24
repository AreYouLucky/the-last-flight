import * as THREE from 'three';
import './style.css';
import { BoardScreen } from './board-screen.ts';
import { STANDING_HEIGHT, TUNING } from './config.ts';
import { FIRST_KIT, type Kit } from './flight/equipment.ts';
import { Flight, type Happening } from './flight/flight.ts';
import { MusicScreen } from './music-screen.ts';
import { loadBest, loadKit, loadTrack, markStorySeen, saveBest, saveKit, saveSound, saveTrack, soundOn, storySeen } from './saves.ts';
import { Sound } from './sound/sound.ts';
import { trackCalled } from './sound/tracks.ts';
import { Story, standAtCliff, titleCamera } from './story.ts';
import { Controls, type Screen, ui } from './ui.ts';
import { BANG, FEATHERS, GLITTER, LEAVES, PLUMES, RUBBLE, SPARKS, SPLASH, SPLINTERS, TIMBER, stars } from './world/particles.ts';
import { POWER_COLORS } from './world/pickups.ts';
import { WorkshopScreen } from './workshop-screen.ts';
import { damp } from './world/shapes.ts';
import { Stage } from './world/stage.ts';

/** After a long pause, such as a hidden tab, carry on from here instead of leaping ahead. */
const LONGEST_FRAME = 0.1;
/** Seconds the crash plays before the score appears. */
const CRASH_SECONDS = 1.1;
/** The colours of the sparks behind a burning firework. */
const TRAIL = BANG.map((burst) => ({ ...burst, count: 1, speed: 2.5, size: 0.17, life: 0.5, gravity: 1 }));
const CRIES = { bird: 'caw', bat: 'squeak', blaze: 'blaze', piranha: 'splash', arrow: 'twang' } as const;
/** Presses are ignored this long after the score appears, so steering taps don't skip it. */
const RESTART_DELAY = 0.25;

ui.setup();
const stage = new Stage(ui.canvas);
const { chicken } = stage;
const sound = new Sound(soundOn(), trackCalled(loadTrack()));
const from = new THREE.Vector3();
const target = new THREE.Vector3();
const spot = new THREE.Vector3();

let screen: Screen = 'title';
/** Seconds since this screen appeared. */
let time = 0;
let best = loadBest();
let story: Story | null = null;
let kit = loadKit();
let flight = new Flight(kit);
let fallSpeed = 0;
let lookX = 0;
let lookY = 0;
let particlesDue = 0;
let isBest = false;
/** How many times his wings have beaten. */
let beats = 0;

function show(next: Screen): void {
  screen = next;
  time = 0;
  ui.show(next);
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
  markStorySeen();
  chicken.wear(kit);
  standAtCliff(stage);
  chicken.pose.fold = 0;
  show('title');
}

function showWorkshop(): void {
  chicken.wear(kit);
  standAtCliff(stage);
  stage.indoors = true;
  stage.workshop.wings.group.visible = false;
  chicken.pose.fold = 0;
  show('workshop');
}

function changeKit(picked: Kit): void {
  kit = picked;
  saveKit(kit);
  chicken.wear(kit);
}

function showBoard(): void {
  if (screen !== 'title') showTitle();
  show('board');
  void board.open();
}

function startFlight(): void {
  standAtCliff(stage);
  if (screen === 'over') titleCamera(stage, 0);
  flight = new Flight(kit);
  for (const clone of stage.clones) {
    clone.wear(kit);
    clone.fade();
  }
  lookX = flight.x;
  lookY = flight.y + 0.5;
  ui.score(flight);
  // A press on Space should now light a firework, not the button that started this.
  (document.activeElement as HTMLElement | null)?.blur();
  sound.play('jump');
  show('flying');
}

function crash(): void {
  fallSpeed = 4;
  stage.particles.burst(chicken.root.position, FEATHERS);
  stage.particles.burst(chicken.root.position, SPLINTERS);
  chicken.rockets.visible = false;
  stage.showClones(0, 0);
  sound.play('crash');
  isBest = flight.points > best;
  if (isBest) {
    best = flight.points;
    saveBest(best);
  }
  ui.result(flight, isBest);
  board.offer({ points: flight.points, metres: flight.metres, seconds: flight.time, kit });
  show('crashed');
}

/** Plays the sound of what just happened. */
function hear({ kind, obstacle }: Happening): void {
  if (kind === 'coin') sound.coin();
  else if (kind === 'debut') sound.play(obstacle?.goblins.length ? 'cackle' : 'alarm');
  else if (kind === 'weather') sound.play('gale');
  else if (kind !== 'strike') sound.play(kind);
  // Something noisy is coming up.
  else {
    if (obstacle?.bars[0]?.look === 'bolt') sound.play('strike');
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
  if (kind === 'push' || kind === 'clone' || kind === 'rebirth' || kind === 'firework') {
    stage.empower(POWER_COLORS[kind]);
    particles.burst(spot, stars(POWER_COLORS[kind]));
    particles.burst(spot, GLITTER);
  }
  if (news.kind === 'fire') for (const burst of BANG) particles.burst(spot, burst);
  if (kind === 'push') stage.startWave();
  if (news.kind === 'strike' && news.obstacle?.bars[0]?.look === 'bolt') stage.weather.flashNow(0.7);
  if (news.kind === 'strike') {
    for (const { look, x } of news.obstacle?.flyers ?? []) if (look === 'piranha') particles.burst(spot.set(x, 0.3, -news.ahead), SPLASH);
  }
  if (news.kind === 'debut') ui.alert(news.note ?? '');
  if (news.kind === 'weather') ui.weather(flight.conditions.sky);
  if (news.kind === 'close') particles.burst(spot, GLITTER);
  if (news.kind === 'swap') {
    particles.burst(spot, FEATHERS);
    particles.burst(spot, SPLINTERS);
    particles.burst(spot, BANG[3]);
  }
  if (news.kind === 'reborn') {
    // He bursts into flames and feathers, and flies on.
    particles.burst(spot, FEATHERS);
    particles.burst(spot, BANG[0]);
    particles.burst(spot, BANG[1]);
  }
  if ((news.kind === 'smash' || news.kind === 'reborn') && news.obstacle) {
    const { bars, flyers } = news.obstacle;
    const animals = flyers.length > 0 && flyers[0].look !== 'blaze';
    const shards = animals ? PLUMES : bars[0]?.look === 'rock' ? RUBBLE : bars[0]?.look === 'bolt' ? BANG[3] : TIMBER;
    spot.z -= 4;
    particles.burst(spot, shards, 14);
    if (bars[0]?.look === 'branch') particles.burst(spot, LEAVES, 14);
    particles.burst(spot, BANG[1], 14);
  }
}

/** Space, Enter, or a press on a Fly button. */
function confirm(): void {
  if (screen === 'story') story?.next();
  else if (screen === 'flying') flight.fire();
  else if (screen === 'title' || screen === 'workshop' || screen === 'board' || screen === 'music') startFlight();
  else if (screen === 'over' && time >= RESTART_DELAY) startFlight();
}

const controls = new Controls(() => {
  if (screen === 'title') startFlight();
}, confirm);
const board = new BoardScreen();
new WorkshopScreen(kit, changeKit);
new MusicScreen(trackCalled(loadTrack()), (track) => {
  saveTrack(track.id);
  return sound.choose(track);
});

function fly(dt: number): void {
  const { camera } = TUNING;
  const { sideSpeed, climbSpeed } = flight.handling;
  const direction = controls.direction;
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
  pose.fold = direction.y < 0 ? 0.45 : 0;
  pose.strength = direction.y > 0 ? 0.62 : 0.16;
  pose.flap = direction.y > 0 ? 17 : 5;
  const beat = Math.floor(chicken.beat / (Math.PI * 2));
  if (beat !== beats && direction.y > 0) sound.play('flap');
  beats = beat;
  // Tipped so the canvas shows from behind.
  pose.twist = 0.5 - climbing * 0.25;
  pose.tuck = 1;

  flight.news().forEach(celebrate);
  const boosting = flight.boost > 0;
  chicken.rockets.visible = boosting;
  if (boosting) {
    pose.fold = 0.35;
    pose.strength = 0.12;
  }
  // The sparks last for as long as nothing can hurt him.
  if (flight.safe > 0) {
    particlesDue += dt * (boosting ? 60 : 30);
    for (; particlesDue >= 1; particlesDue -= 1) {
      stage.particles.burst(spot.set(flight.x + (Math.random() - 0.5) * 0.9, flight.y - 0.15, 1), TRAIL[Math.floor(Math.random() * 3)], 12);
    }
  }
  stage.widen(boosting ? 14 : 0, dt);
  // They slide out from him, and back in at the end.
  const { seconds, aside } = TUNING.clone;
  stage.showClones(Math.min(1, flight.clones * 3, (seconds - flight.clones) * 3 + 0.05) * Number(flight.clones > 0), aside, flight.sides);

  const above = camera.above * (0.6 + 0.4 * stage.stepBack);
  from.set(flight.x * 0.86, flight.y * 0.86 + 1.1 + above * 0.55, camera.behind * stage.stepBack);
  lookX = damp(lookX, flight.x * 0.92, camera.follow, dt);
  lookY = damp(lookY, flight.y * 0.9 + 0.7, camera.follow, dt);
  stage.chase(from, target.set(lookX, lookY, -9), camera.follow, dt);

  ui.score(flight);
  ui.sky(flight.conditions);
  if (flight.crashed) crash();
}

function tumble(dt: number): void {
  fallSpeed -= 17 * dt;
  const { root, body } = chicken;
  root.position.y = Math.max(0.2, root.position.y + fallSpeed * dt);
  root.position.z += 3 * dt * Math.max(0, 1 - time);
  body.rotation.x += 7 * dt;
  body.rotation.z += 3 * dt;
  chicken.wings.scatter(Math.min(time, 3));
  if (time >= CRASH_SECONDS && screen === 'crashed') {
    ui.best(best);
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

/** Moves the game on by `dt` seconds and draws it. */
function tick(dt: number): void {
  time += dt;
  let wind = 0;

  if (screen === 'story' && story) {
    story.update(dt);
    if (story.done) showTitle();
    else ui.caption(story.caption);
  }
  if (screen === 'workshop') turnAround();
  if (screen === 'title' || screen === 'board' || screen === 'music') {
    titleCamera(stage, time);
    chicken.pose.strength = 0.08;
  } else if (screen === 'flying') {
    wind = Math.min(1.7, flight.speed / TUNING.difficulty.speed.end);
    fly(dt);
  } else if (screen === 'crashed' || screen === 'over') {
    tumble(dt);
  }

  const inFlight = screen === 'flying' || screen === 'crashed' || screen === 'over';
  if (inFlight) stage.show(flight.obstacles, flight.pickups);
  if (screen !== 'flying') stage.widen(0, dt);
  stage.render(dt, wind);

  const ended = screen === 'crashed' || screen === 'over';
  const mood = ended ? 'sad' : screen === 'flying' ? 'flight' : screen === 'music' ? 'listen' : 'quiet';
  sound.update(mood, wind, stage.conditions);
}

function resize(): void {
  stage.resize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);
resize();
ui.best(best);
const onClick = (buttons: string, action: () => void) => {
  for (const button of document.querySelectorAll(buttons)) button.addEventListener('click', action);
};
onClick('button:not(#fire, #sound, #tracks button)', () => sound.play('click'));
onClick('.fly', confirm);

function switchSound(): void {
  sound.enabled = !sound.enabled;
  saveSound(sound.enabled);
  showSound();
}
const showSound = () => ui.sound.setAttribute('aria-pressed', String(sound.enabled));
showSound();
ui.sound.addEventListener('click', (event) => {
  switchSound();
  // After a tap, Space should fire a firework again, not press this button.
  if (event.detail > 0) ui.sound.blur();
});
window.addEventListener('keydown', (event) => {
  const typing = event.target instanceof HTMLInputElement;
  if (event.code === 'KeyM' && !event.repeat && !typing && !event.ctrlKey && !event.metaKey) switchSound();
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
onClick('.to-workshop', showWorkshop);
onClick('.to-board', showBoard);
onClick('.to-title', showTitle);
onClick('#to-music', () => show('music'));
ui.replay.addEventListener('click', startStory);
ui.skip.addEventListener('click', showTitle);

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
      stage, sound, tick, changeKit, startStory, showTitle,
      pause: (paused: boolean) => { running = !paused; },
      get screen() { return screen; },
      get flight() { return flight; },
      get story() { return story; },
    },
  });
}
