import { inject } from '@vercel/analytics';
import * as THREE from 'three';
import './style.css';
import { type BoardKind, BoardScreen } from './board-screen.ts';
import { boardConnected, cleanName, makeChallenge, openChallenge } from './board.ts';
import { GAME_TITLE, STANDING_HEIGHT, TUNING } from './config.ts';
import { dailyFlight, kitOf, today } from './flight/daily.ts';
import { Ghost, type Race, Recorder, linkTo, pack, planOf, raceFrom, raceIn, unpack } from './race.ts';
import { Buzz } from './buzz.ts';
import { AGAIN, GIFTS, PRIZE, Visits, WEEK } from './flight/visits.ts';
import type { Step } from './flight/lesson.ts';
import { offerGift, showWeek } from './gift-screen.ts';
import { FIRST_KIT, type Kit, improve, nextPart } from './flight/equipment.ts';
import { PAGES, PAGES_REWARD } from './flight/pages.ts';
import { BOSSES, BOSS_NAMES, type Boss } from './flight/bosses.ts';
import type { Cause } from './flight/deaths.ts';
import { Flight, type Happening } from './flight/flight.ts';
import { CARRIED, isPower } from './flight/pickups.ts';
import { iconOf } from './world/icons.ts';
import { type Looks, Wardrobe, wareIn } from './flight/looks.ts';
import { Missions, missionText } from './flight/missions.ts';
import { fillGuide } from './guide-screen.ts';
import { MusicScreen } from './music-screen.ts';
import { ProfileScreen } from './profile-screen.ts';
import {
  beenHome, knowsSteering, loadBest, loadDaily, loadKit, loadMissions, loadSensitivity, loadSteering, loadTrack, loadVolumes, loadWardrobe, markHome, markSteering,
  markStorySeen, saveBest, saveDaily, saveKit, saveMissions, saveSensitivity, saveSound, saveSteering, saveTrack, saveVolumes, saveWardrobe, soundOn, storySeen,
} from './saves.ts';
import {
  hasFlown, isTaught, loadName, loadPages, loadRush, loadVisits, markTaught, playerId, savePages, saveRush, saveVibration, saveVisits, vibrationOn,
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
import { HOME_COLOR, colorOf } from './world/portal.ts';
import { BANG, EMBERS, SHELLS, FEATHERS, GLITTER, LEAVES, PLUMES, POPCORN, RUBBLE, SPARKS, SPLASH, SPLINTERS, TIMBER, stars } from './world/particles.ts';
import { POWER_COLORS, RING_COLOR } from './world/pickups.ts';
import { Pictures } from './world/pictures.ts';
import { Portrait } from './world/portrait.ts';
import { WorkshopScreen } from './workshop-screen.ts';
import { damp } from './world/shapes.ts';
import { Stage } from './world/stage.ts';

/** Counts visits once deployed on Vercel. */
inject({ mode: import.meta.env.PROD ? 'production' : 'development' });

/** After a long pause, such as a hidden tab, carry on from here instead of leaping ahead. */
const LONGEST_FRAME = 0.1;
/** Seconds the crash plays before the score appears. */
const CRASH_SECONDS = 1.1;
/** Seconds to get ready after a pause. */
const COUNTDOWN = 3;
const CRIES = { bird: 'caw', bat: 'squeak', blaze: 'blaze', piranha: 'splash', arrow: 'twang', feather: 'volley', eagle: 'screech', fireball: 'breath', snake: 'hiss', laser: 'zap', yetimite: 'growl', spark: 'strike', whale: 'whale', net: 'cast',
  ghost: 'wail', skull: 'breath', angel: 'choir', light: 'twang', asteroid: 'meteor', meteor: 'meteor', saucer: 'saucer', beam: 'zap', cog: 'clank', wrench: 'cast',
  bomb: 'lit', balloon: 'propeller', king: 'chomp', hex: 'hex', blade: 'volley', rival: 'cockcrow',
  knife: 'chop', pan: 'pan', bangus: 'splash', umbrella: 'gale', tsinelas: 'cast', jeepney: 'beep', bus: 'beep', cone: 'cast', kwitis: 'whistle', lechon: 'oink', plane: 'whistle', doodle: 'cackle', pencil: 'cast', echo: 'rewind' } as const;
/** What he hears first in each world. */
const REALM_CRIES = { underworld: 'wail', olympus: 'choir', space: 'saucer', machine: 'clank', kitchen: 'sizzle', palengke: 'bell', edsa: 'beep', fiesta: 'whistle', nest: 'musicbox', glitch: 'glitch', past: 'rewind' } as const;
/** How strongly the drums join the music in each stage. */
const DRIVE = [0.8, 0.85, 0.9, 0.95, 1];
/** What each boss sounds like when it comes, and when it is beaten. */
const BOSS_CRIES = { eagle: 'screech', dragon: 'roar', medusa: 'hiss', aliens: 'saucer', yeti: 'growl', zeus: 'thunder', poseidon: 'surge', nomads: 'horn',
  airship: 'propeller', king: 'chomp', queen: 'shriek', witch: 'spell', rival: 'cockcrow' } as const;
const BOSS_ENDS = { eagle: 'screech', dragon: 'avalanche', medusa: 'pit', aliens: 'saucer', yeti: 'splash', zeus: 'strike', poseidon: 'whale', nomads: 'splash',
  airship: 'deflate', king: 'splash', queen: 'shriek', witch: 'warp', rival: 'clank' } as const;
/** Presses are ignored this long after the score appears, so steering taps don't skip it. */
const RESTART_DELAY = 0.25;

ui.setup();
const stage = new Stage(ui.canvas);
const { chicken } = stage;
ui.icon = (kind) => iconOf(kind, stage.renderer);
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
const visits = new Visits(loadVisits());
/** Only on phones: some computers say they can, but nothing happens. */
const buzz = new Buzz(vibrationOn(), 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches ? (pattern) => void navigator.vibrate(pattern) : null);
let flight = new Flight(kit);
/** The day of the daily flight he is on, or null for another one. */
let day: string | null = null;
/** True for a boss rush. */
let rush = false;
/** Who he races against now, and the race he was sent a link to. */
let ghost: Ghost | null = null;
let challenger: Race | null = null;
/** Writes down where he flies, for a friend to race against. */
let recorder = new Recorder();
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
const worn = (): Kit => (day ? kitOf(day) : ghost ? ghost.race.kit : kit);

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

/** Everything as it is between two flights. */
function rest(): void {
  story = null;
  flightWaits = false;
  day = null;
  rush = false;
  ghost = null;
  stage.rival.update(null, 0);
  dress();
  standAtCliff(stage);
  chicken.pose.fold = 0;
}

function showTitle(): void {
  rest();
  markStorySeen();
  ui.rushBest(loadRush());
  showGiftButton();
  show('title');
}

/** A gift for coming back, once he knows what the game is. */
const showGiftButton = () => offerGift(hasFlown() ? visits.due(today()) : null);

/** He gets the gift of today, and sees what comes next. */
function takeGift(): void {
  const prize = !wardrobe.has(PRIZE.part, PRIZE.id);
  const gift = visits.take(today());
  showGiftButton();
  if (gift === null) return;
  saveVisits(visits.state);
  const won = gift === WEEK && prize;
  if (won) wardrobe.give(PRIZE.part, PRIZE.id);
  else wardrobe.coins += GIFTS[gift - 1] ?? AGAIN;
  saveWardrobe(wardrobe.state);
  sound.play(won ? 'best' : 'buy');
  showWeek(gift, prize, won, prize ? pictures.ofLook('feathers', { ...wardrobe.looks, hat: 'none', [PRIZE.part]: PRIZE.id }, FIRST_KIT) : '');
  show('gift');
}

/** Whoever came for a race hasn't seen the story yet. */
const goHome = () => (storySeen() ? showTitle() : startStory());

/** Someone sent this link: shows whom to race against. */
async function openRace(asked: NonNullable<ReturnType<typeof raceIn>>): Promise<void> {
  const [title, about, start] = ['#race-title', '#race-about', '#race-start'].map((part) => document.querySelector<HTMLElement>(part)!);
  rest();
  title.textContent = 'A race!';
  about.textContent = 'Loading…';
  start.hidden = true;
  show('race');
  // Next time it opens the game as usual.
  history.replaceState(null, '', location.pathname);
  let problem = 'This race is gone. Links work for 90 days.';
  const packed = 'packed' in asked ? asked.packed : await openChallenge(asked.id).catch(() => {
    problem = 'Could not load the race. Check your connection and open the link again.';
    return null;
  });
  if (screen !== 'race') return;
  const race = packed && unpack(packed);
  if (!race) {
    about.textContent = problem;
    return;
  }
  challenger = race;
  title.textContent = `${race.name} dares you!`;
  about.textContent = `${race.points.toLocaleString('en')} points, ${race.metres.toLocaleString('en')} m. You fly the same course with the same gear, next to their ghost.`;
  start.hidden = false;
  start.focus();
}

/** Makes the link to a race against this flight, once. */
let raceLink: Promise<string | null> | null = null;
async function makeLink(): Promise<string | null> {
  const race = raceFrom(flight, recorder, worn(), cleanName(loadName()) ?? 'A friend');
  const packed = race && pack(race);
  if (!race || !packed) return null;
  const id = boardConnected ? await makeChallenge(playerId(), race.name, race.points, packed).catch(() => undefined) : undefined;
  return linkTo(`${location.origin}${location.pathname}`, { id, packed });
}

/** Sends a friend the link: with the phone's own menu, or else it is copied. */
async function challenge(): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>('#challenge')!;
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = 'One moment…';
  const link = await (raceLink ??= makeLink());
  button.disabled = false;
  button.textContent = link ? 'Send the link' : 'Too long to race';
  if (!link) return;
  const text = `I got ${flight.points.toLocaleString('en')} points in ${GAME_TITLE}. Race my ghost!`;
  if (touchscreen && navigator.share) {
    try {
      await navigator.share({ text, url: link });
      return;
    } catch (error) {
      // They closed the menu, or the phone wants another tap. Anything else: copy it.
      if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')) return;
    }
  }
  const field = document.querySelector<HTMLInputElement>('#race-link')!;
  try {
    await navigator.clipboard.writeText(`${text} ${link}`);
    button.textContent = 'Link copied';
  } catch {
    // Some apps don't allow that: then they can copy it by hand.
    field.hidden = false;
    field.value = link;
    field.select();
  }
}

/** Forgets the link of the flight before, and offers a race if this one can be raced. */
function offerRace(): void {
  raceLink = null;
  const button = document.querySelector<HTMLButtonElement>('#challenge')!;
  button.textContent = ghost ? 'Race me back' : 'Race a friend';
  button.disabled = false;
  button.hidden = day !== null || rush || !raceFrom(flight, recorder, worn(), '');
  document.querySelector<HTMLInputElement>('#race-link')!.hidden = true;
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
  stage.power(flight.powers, flight.size * TUNING.inFlight);
  aim(0);
  stage.camera.position.copy(from);
  stage.camera.lookAt(target);
  getReady();
}

/** Shows him in armor that isn't his yet. */
const tryOn = (shown: Kit) => chicken.wear(shown, wardrobe.looks);

function enterWorkshop(): void {
  day = null;
  rush = false;
  dress();
  standAtCliff(stage);
  stage.indoors = true;
  stage.workshop.wings.group.visible = false;
  chicken.pose.fold = 0;
}

function showWorkshop(): void {
  enterWorkshop();
  show('workshop');
  workshop.refresh(kit);
}

/** What he found so far, and how many pages are missing. */
function showPages(): void {
  const found = loadPages();
  document.querySelector('#notebook')!.replaceChildren(...PAGES.map(({ title, text }, i) => {
    const page = document.createElement('li');
    page.append(Object.assign(document.createElement('strong'), { textContent: i < found ? title : `Page ${i + 1}` }), i < found ? text : 'Still hidden in the dream nest.');
    page.toggleAttribute('data-missing', i >= found);
    return page;
  }));
  show('pages');
}

/** Another page of his notebook. */
function findPage(): void {
  const found = loadPages();
  if (found === PAGES.length) return;
  savePages(found + 1);
  ui.alert(`Notebook: page ${found + 1} of ${PAGES.length}`, true);
  document.querySelector<HTMLElement>('#to-pages')!.hidden = false;
  if (found + 1 < PAGES.length) return;
  wardrobe.coins += PAGES_REWARD;
  saveWardrobe(wardrobe.state);
}

/** What the ambush left behind: a rare part for his wings, or coins if he has them all. */
function findPart(): void {
  const part = nextPart(kit, Math.random());
  if (part) {
    kit = { ...improve(kit, part), part: kit.part === 'plain' ? part.id : kit.part };
    saveKit(kit);
    if (!day && !ghost) dress();
  } else {
    wardrobe.coins += TUNING.warp.spare;
    saveWardrobe(wardrobe.state);
  }
  ui.alert(part ? `Rare part: ${part.name}` : `+${TUNING.warp.spare} coins`, true);
}

function showShop(): void {
  enterWorkshop();
  show('shop');
  shop.inARow = visits.inARow(today());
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

function showBoard(kind: BoardKind = day ? 'today' : rush ? 'rush' : 'all'): void {
  if (screen !== 'title') showTitle();
  show('board');
  void board.open(kind);
}

/** Wakes up the motion sensor if he is steered with it. Runs from the tap that starts the flight. */
function steer(): void {
  controls.level();
  void controls.use(steering).then((problem) => {
    if (problem && (screen === 'flying' || screen === 'ready')) ui.alert('No tilt here: swipe to steer');
  });
}

/** Takes off: on a new course, on the daily flight of today, for a boss rush, or on the course of a friend. */
function startFlight(kind: BoardKind = 'all', race: Race | null = null): void {
  day = kind === 'today' ? today() : null;
  rush = kind === 'rush';
  ghost = race && new Ghost(race);
  if (race) stage.rival.become(race.kit, race.name);
  recorder = new Recorder();
  standAtCliff(stage);
  if (screen === 'over') titleCamera(stage, 0);
  dress();
  const lesson = !day && !race && !rush && best === 0 && !isTaught();
  flight = day ? dailyFlight(day) : race ? new Flight(race.kit, undefined, planOf(race)) : new Flight(kit, undefined, { mode: rush ? 'rush' : 'normal', lesson });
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

/** What each step of the lesson says. The last one is called out like a new place. */
function teach(step: Step | null): void {
  if (step === 'steer') ui.teach(hintFor(steering));
  else if (step === 'climb') ui.teach('Now climb over the logs!');
  else if (step === 'coins') ui.teach('Grab the coins! They buy gear and costumes.');
  else if (step === 'firework') ui.teach(touchscreen ? 'No way through? Tap the firework!' : 'No way through? Press Space for a firework!', true);
  else ui.teach('');
}

function pause(): void {
  if (screen !== 'flying' && screen !== 'ready') return;
  buzz.stop();
  saveMissions(missions.state);
  ui.missions(missions);
  ui.clearTakeOff();
  show('paused');
  ui.pauseMenu('menu');
}

/** Three, two, one, so he doesn't fly on before your fingers are back. */
function getReady(): void {
  (document.activeElement as HTMLElement | null)?.blur();
  ui.score(flight);
  ui.clearTakeOff();
  if (flight.learning && flight.boost === 0) teach(flight.teaching);
  steer();
  show('ready');
}

/** Keeps the score of this flight if it is his best. */
function keepScore(): void {
  if (ghost) {
    // On a course he can try again and again, with borrowed gear. It is between the two of them.
    isBest = flight.points > ghost.race.points;
    ui.raceResult(flight, ghost.race);
    return;
  }
  if (rush) {
    const { wins, time } = flight;
    const before = loadRush();
    isBest = wins > before.bosses || (flight.finished && wins === before.bosses && time < before.seconds);
    if (isBest) saveRush({ bosses: wins, seconds: time });
    ui.rushResult(flight, before, isBest);
    return;
  }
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
  ui.result(flight, most, isBest);
}

/** The end of a flight: counts his points and coins. */
function settle(): void {
  keepScore();
  wardrobe.coins += flight.coins;
  saveWardrobe(wardrobe.state);
  saveMissions(missions.state);
  ui.earned(flight.coins, wardrobe.coins, completed);
  ui.epitaph(flight.cause);
  sound.flightOver();
  offerRace();
  board.offer(ghost || (rush && !flight.finished) ? null : { points: flight.points, metres: flight.metres, seconds: flight.time, kit: worn(), day, rush });
}

/** Every boss of the rush is beaten. */
function finishRush(): void {
  settle();
  sound.play('best');
  for (const [x, y] of [[-3, 3], [3, 4], [0, 6]]) for (const burst of bang) stage.particles.burst(spot.set(flight.x + x, flight.y + y, -8), burst);
  show('over');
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
  stage.power(undefined, TUNING.inFlight);
  stage.shield(0, 1);
  ui.warning(false);
  flight.cobs.length = 0;
  sound.play('crash');
  buzz.play('crash');
  if (flight.cause) takePicture(flight.cause);
  settle();
  show('crashed');
}

/** Plays the sound of what just happened. */
function hear({ kind, obstacle, times = 1, note }: Happening): void {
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
  else if (kind === 'weather' || kind === 'gust') sound.play('gale');
  else if (kind === 'storm') for (const name of ['screech', 'thunder', 'alarm'] as const) sound.play(name);
  else if (kind === 'ring') sound.play('portal');
  else if (kind === 'horn') sound.play('beep');
  else if (kind === 'bump') sound.play('smash');
  else if (kind === 'lesson') {
    if (note === 'real') sound.play('mission');
  }
  else if (kind === 'sent') sound.play('hex');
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

/** Lets the phone buzz for what he should feel. */
function feel({ kind, obstacle }: Happening): void {
  if (kind === 'close' || kind === 'bump') buzz.play('close');
  else if (kind === 'hurt' || kind === 'swap' || kind === 'cracked') buzz.play('hurt');
  else if (kind === 'debut' && obstacle?.boss) buzz.play('boss');
  else if (kind === 'strike' && obstacle?.bars[0]?.look === 'bolt') buzz.play('bolt');
}

/** Shows what just happened: sparkles, bangs and flying rubble. */
function celebrate(news: Happening): void {
  const { particles } = stage;
  spot.set(news.x, news.y, -news.ahead);
  ui.gain(news);
  hear(news);
  feel(news);
  if (news.kind === 'coin') particles.burst(spot, SPARKS);
  const { kind } = news;
  if (kind === 'pop') particles.burst(spot, POPCORN);
  if (isPower(kind) || kind === 'firework') {
    stage.empower(POWER_COLORS[kind]);
    particles.burst(spot, stars(POWER_COLORS[kind]));
    particles.burst(spot, GLITTER);
  }
  if (kind === 'lesson') {
    teach(news.note as Step);
    if (news.note === 'real') {
      markTaught();
      ui.alert('Now for real!', true);
      stage.empower(0xffd447);
    }
  }
  // He found the button.
  if (kind === 'fire' && flight.learning) ui.teach('');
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
  if (kind === 'ring') {
    stage.empower(RING_COLOR);
    particles.burst(spot, stars(RING_COLOR));
  }
  if (kind === 'storm') {
    ui.alert(news.note ?? '');
    stage.weather.flashNow(0.8);
    if (flight.boss) stage.flinch(flight.boss.kind);
  }
  if (kind === 'burn') particles.burst(spot, EMBERS);
  if (kind === 'turned') particles.burst(spot, SPARKS);
  if (kind === 'blast' || kind === 'crow') stage.gadgets.spread(kind);
  if (kind === 'blast') {
    particles.burst(spot, RUBBLE);
    particles.burst(spot, SPLASH);
  }
  if (kind === 'cracked') particles.burst(spot, SHELLS);
  if (kind === 'laid') particles.burst(spot, stars(POWER_COLORS.egg));
  if (kind === 'spilt') particles.burst(spot, stars(0xffe45c), 10);
  if (kind === 'hatched') {
    particles.burst(spot, SHELLS);
    particles.burst(spot, FEATHERS);
    stage.empower(POWER_COLORS.hatch);
  }
  if (kind === 'explode') {
    for (const burst of BANG) particles.burst(spot, burst);
    stage.weather.flashNow(0.5);
  }
  if (kind === 'release') particles.burst(spot, BANG[0]);
  if (kind === 'dizzy' || kind === 'heavy') stage.empower(POWER_COLORS[kind]);
  // The label under the points says where he is, so nothing covers the middle of the screen.
  if (kind === 'portal') ui.alert(news.note ?? '', true);
  if (kind === 'chain') {
    ui.alert(news.note ?? '', true);
    stage.empower(0xffd447);
    particles.burst(spot, GLITTER);
  }
  if (kind === 'part') {
    findPart();
    stage.empower(0xffd447);
    for (const burst of bang) particles.burst(spot, burst);
  }
  if (kind === 'page') {
    findPage();
    particles.burst(spot, stars(POWER_COLORS.page));
  }
  if (kind === 'hop') {
    ui.flash(POWER_COLORS.gun);
    stage.empower(POWER_COLORS.gun);
    particles.clear();
  }
  if (kind === 'warp' || kind === 'back') {
    const { warp } = flight;
    const color = kind === 'warp' && warp ? colorOf(warp) : HOME_COLOR;
    ui.flash(color);
    ui.alert('', true);
    stage.empower(color);
    // Whoever was after him stays behind.
    stage.hideBosses();
    particles.clear();
    if (kind === 'warp' && warp) sound.play(REALM_CRIES[warp.realm]);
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
  // The storm is announced when it breaks loose.
  if (news.kind === 'debut' && !(news.obstacle?.boss?.storm && !news.obstacle.boss.furious)) ui.alert(news.note ?? '');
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
  if ((kind === 'smash' || kind === 'hurt' || kind === 'bump') && news.obstacle) {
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
const NO_FEATHERS: string[] = ['bomb', 'hex', 'balloon', 'blaze', 'asteroid', 'meteor', 'saucer', 'cog', 'wrench', 'skull',
  'knife', 'pan', 'umbrella', 'tsinelas', 'jeepney', 'bus', 'cone', 'kwitis', 'lechon', 'plane', 'doodle', 'pencil'];
const ROCKS: string[] = ['rock', 'fang', 'column', 'asteroid', 'meteor', 'concrete', 'crayon'];

/** What throws him somewhere, so he isn't led back to where he was. */
const CARRY_OFF: Happening['kind'][] = ['hop', 'warp', 'back', 'gush', 'swap', 'swing', 'dizzy'];

/** The screens he can take off from. */
const FROM_MENU: Screen[] = ['title', 'workshop', 'board', 'music', 'steering', 'shop', 'missions', 'more', 'profile', 'pages', 'guide', 'gift'];

/** Space, Enter, or a press on a Fly button. */
function confirm(): void {
  if (screen === 'story') story?.next();
  else if (screen === 'flying') flight.fire();
  else if (screen === 'ending') story?.next();
  else if (screen === 'paused') getReady();
  else if (FROM_MENU.includes(screen)) startFlight(screen === 'board' ? board.kind : 'all');
  // Another try at the same kind of flight.
  else if (screen === 'over' && time >= RESTART_DELAY) startFlight(day ? 'today' : rush ? 'rush' : 'all', ghost?.race);
  else if (screen === 'race' && challenger) startFlight('all', challenger);
}

const controls = new Controls(() => {
  if (screen === 'title') startFlight();
}, confirm);
const board = new BoardScreen(() => hangBosses('#rush-faces'));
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
const pictures = new Pictures(stage.renderer);
const workshop = new WorkshopScreen(kit, wardrobe, changeKit, tryOn, (slot, shown) => pictures.ofItem(slot, shown), () => {
  saveWardrobe(wardrobe.state);
  sound.play('buy');
  stage.particles.burst(spot.set(0, 1, 1.4), GLITTER);
  stage.empower(0xffd447);
});
const shop = new ShopScreen(wardrobe, dress, (bought) => {
  saveWardrobe(wardrobe.state);
  sound.play(bought ? 'buy' : 'cluck');
}, (part, looks) => pictures.ofLook(part, looks, FIRST_KIT), (take) => pictures.later(take));

/** Explains the power-ups, on a screen of its own or in the pause menu, from the top. */
function openGuide(inside: string): void {
  const guide = document.querySelector<HTMLElement>(`${inside} .guide`)!;
  fillGuide(guide, (kind, place) => pictures.later(() => { place.style.backgroundImage = `url(${ui.icon(kind)})`; }));
  requestAnimationFrame(() => { guide.scrollTop = 0; });
}

/** Puts the pictures of bosses where they belong. */
function hangBosses(places: string): void {
  for (const place of document.querySelectorAll<HTMLElement>(`${places} [data-boss]`)) {
    if (place.style.backgroundImage) continue;
    pictures.later(() => { place.style.backgroundImage = `url(${pictures.ofBoss(place.dataset.boss as Boss)})`; });
  }
}
document.querySelector('#rush-faces')!.append(...BOSSES.map((kind) => {
  const face = document.createElement('i');
  face.dataset.boss = kind;
  face.title = BOSS_NAMES[kind].name;
  return face;
}));
hangBosses('#to-rush');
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

/** Shows where the other one was by now. */
function raceOn(rival: Ghost, dt: number): void {
  const { race } = rival;
  const spot = flight.warp ? null : rival.spotAt(flight.time);
  const ahead = spot && !spot.away ? rival.placeOn(flight.tape.marks, spot.at) - flight.at : null;
  stage.rival.update(spot && ahead !== null ? { x: spot.x, y: spot.y, ahead, aside: Math.hypot(spot.x - flight.x, spot.y - flight.y) } : null, dt);
  if (rival.beaten || flight.points <= race.points) return;
  rival.beaten = true;
  ui.alert(`You beat ${race.name}!`, true);
  sound.play('mission');
}

function fly(dt: number): void {
  const { sideSpeed, climbSpeed } = flight.handling;
  const direction = controls.steer(flight);
  flight.step(dt, direction);
  recorder.note(flight);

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
  if (news.some(({ kind }) => CARRY_OFF.includes(kind))) controls.carried();
  ui.warning(flight.warned, flight.open && flight.boss !== null);
  for (const { mission, reward } of missions.follow(flight, news)) {
    wardrobe.coins += reward;
    saveWardrobe(wardrobe.state);
    saveMissions(missions.state);
    ui.finished(mission, reward);
    completed.push(missionText(mission));
    sound.play('mission');
  }
  const burning = flight.boost > 0;
  const boosting = burning || flight.riding !== null || flight.swing !== null;
  chicken.rockets.visible = burning;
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
  stage.widen(flight.riding !== null ? 20 : boosting ? 14 : 0, dt);
  // They slide out from him, and back in at the end.
  const { seconds, aside } = TUNING.clone;
  stage.showClones(Math.min(1, flight.clones * 3, (seconds - flight.clones) * 3 + 0.05) * Number(flight.clones > 0), aside, flight.sides);

  // He gets a little smaller as he leaves the cliff.
  const away = Math.min(1, Math.max(0, flight.at / 25));
  stage.power(flight.powers, flight.size * (1 - (1 - TUNING.inFlight) * away));
  stage.shield(flight.shield, TUNING.shield.seconds);

  aim(dt);
  stage.chase(from, target, TUNING.camera.follow, dt);

  if (ghost) raceOn(ghost, dt);
  ui.score(flight, ghost ? { name: ghost.race.name, points: ghost.pointsAt(flight.time) } : undefined);
  ui.sky(flight.conditions);
  if (flight.crashed) crash();
  else if (flight.finished) finishRush();
  else if (!rush && news.some(({ kind }) => kind === 'home') && !beenHome()) {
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
  if (screen === 'title' || screen === 'board' || screen === 'music' || screen === 'steering' || screen === 'missions' || screen === 'more' || screen === 'profile' || screen === 'pages' || screen === 'guide' || screen === 'gift' || screen === 'race') {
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
    stage.show(flight.obstacles, flight.pickups, flight.boss, dt, flight.cobs, flight.gate, flight.crashed ? null : flight);
  }
  // The menus and the stories are in the real world.
  else stage.journey = null;
  if (screen !== 'flying') stage.widen(0, dt);
  pictures.work();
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
onClick('button:not(#fire, #sword, #shield, #item, #sound, #tracks button)', () => sound.play('click'));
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
/** The same switch, in the pause menu and under Steering. */
const switches = document.querySelectorAll<HTMLInputElement>('.vibration input');
function showVibration(): void {
  for (const input of switches) {
    input.checked = buzz.on;
    input.parentElement!.hidden = !buzz.works;
    input.parentElement!.querySelector('b')!.textContent = buzz.on ? 'On' : 'Off';
  }
}
showVibration();
for (const input of switches) {
  input.addEventListener('change', () => {
    buzz.on = input.checked;
    saveVibration(buzz.on);
    showVibration();
    // So he knows what it is like.
    buzz.play('boss');
  });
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
    else if (event.code === 'Escape' && ui.deepInMenu) ui.pauseMenu('menu');
    else getReady();
  }
  if (event.repeat || typing || event.ctrlKey || event.metaKey) return;
  if (screen === 'flying' && event.code === 'KeyQ') flight.use('sword');
  if (screen === 'flying' && event.code === 'KeyE') flight.use('shield');
  if (screen === 'flying' && event.code === 'KeyR') flight.useItem();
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
for (const [button, use] of [...CARRIED.map((kind) => [ui.carried[kind], () => flight.use(kind)] as const), [ui.item, () => flight.useItem()] as const]) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    use();
  });
  button.addEventListener('click', (event) => {
    if (event.detail === 0) use();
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
onClick('#to-daily', () => showBoard('today'));
onClick('#to-rush', () => showBoard('rush'));
onClick('#share', () => {
  const [cause, joke] = ['#cause', '#joke'].map((part) => document.querySelector(part)!.textContent ?? '');
  const label = ui.share.lastChild!;
  const score = rush ? `${flight.wins} of ${BOSSES.length} bosses` : `${flight.points.toLocaleString('en')} points${day ? ' today' : ''}`;
  share({ picture: ui.picture, cause, joke, score })
    .then((text) => { label.textContent = text; })
    .catch((error) => console.warn(error));
});
onClick('.to-shop', showShop);
onClick('.to-missions', showMissions);
onClick('#to-ending', startEnding);
onClick('#pause', pause);
onClick('#resume', getReady);
onClick('#to-settings', () => ui.pauseMenu('settings'));
onClick('#settings-back', () => ui.pauseMenu('menu'));
onClick('#to-help', () => {
  openGuide('#help');
  ui.pauseMenu('help');
});
onClick('#help-back', () => ui.pauseMenu('menu'));
onClick('#to-guide', () => {
  openGuide('#guide');
  show('guide');
});
// Any other press closes the list of missions again.
document.addEventListener('click', ({ target }) => {
  if (screen === 'over') ui.unfold((target as HTMLElement).closest('#completed-count') ? undefined : false);
});
onClick('#menu-full', () => void switchFull());
onClick('#stop', stopHere);
// Someone called, or another tab is open.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  // The page may have been open since yesterday.
  else if (screen === 'title') showGiftButton();
});
onClick('.to-title', goHome);
onClick('#challenge', () => void challenge());
onClick('#race-start', confirm);
onClick('.to-more', () => show('more'));
onClick('.to-profile', () => {
  const fromBoard = screen === 'board';
  show('profile');
  profile.open(best, wardrobe.coins, fromBoard);
});
onClick('#profile-back', () => (profile.fromBoard ? showBoard(board.kind) : show('more')));
onClick('#to-gift', takeGift);
onClick('#gift-wear', () => {
  wardrobe.wear(PRIZE.part, PRIZE.id);
  saveWardrobe(wardrobe.state);
  dress();
  document.querySelector<HTMLElement>('#gift-wear')!.hidden = true;
  sound.play('cluck');
});
onClick('#to-music', () => show('music'));
onClick('#to-steering', () => show('steering'));
onClick('#to-pages', showPages);
document.querySelector<HTMLElement>('#to-pages')!.hidden = loadPages() === 0;
ui.replay.addEventListener('click', startStory);
ui.skip.addEventListener('click', () => (screen === 'ending' ? leaveEnding() : showTitle()));

const asked = raceIn(location.href);
if (asked) void openRace(asked);
else if (storySeen()) showTitle();
else startStory();

let last = performance.now();
let running = true;
stage.renderer.setAnimationLoop((now: number) => {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, (now - last) / 1000));
  if (screen === 'flying' && running) stage.keepUp((now - last) / 1000);
  last = now;
  if (running) tick(dt);
});

// For checking the game from the browser console during development.
if (import.meta.env.DEV) {
  void import('./dev.ts').then(({ addDevMenu }) => addDevMenu({
    flying: () => {
      if (screen === 'paused') getReady();
      else if (screen !== 'flying' && screen !== 'ready') startFlight();
      return flight;
    },
  }));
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
