import '@fontsource/overpass/latin-700.css';
import '@fontsource/overpass/latin-900.css';
import './ui/style.css';
import { Audio } from './audio';
import { Announcer } from './game/announcer';
import { CAR, LANE_SPEED, LEFT, MIDDLE, RIGHT, STEP } from './game/config';
import { difficultyAt, laneX, playerDistance, type Vehicle } from './game/motion';
import { Game } from './game/state';
import { detectLanguage, isLanguage } from './i18n';
import { listenForInput } from './input';
import { Scene } from './render/scene';
import { share } from './share';
import { storage } from './storage';
import { Ui } from './ui/ui';

type Phase = 'menu' | 'playing' | 'paused' | 'countdown' | 'crashing' | 'over';

/** Long enough to see the crash, and to avoid restarting with a leftover tap. */
const CRASH_TIME = 1.35;
const COUNTDOWN_SECONDS = 3;
const HINT_SECONDS = 4;
const MAX_FRAME = 0.1;

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const audio = new Audio(storage.muted);

let phase: Phase = 'menu';
let game = new Game();
/** Time not yet covered by a full step of the rules. */
let remainder = 0;
let phaseTime = 0;
let menuTime = 0;
let announcer = new Announcer();
/** The first joke on the message boards. Each one after that shows the next joke. */
let firstJoke = randomIndex();
let isFirstRun = storage.best === 0;

const ui = new Ui(document.querySelector<HTMLElement>('#ui')!, {
  play: start,
  pause,
  resume: () => {
    audio.unlock();
    setPhase('countdown');
    ui.show(null);
  },
  menu: () => {
    audio.stopDriving();
    setPhase('menu');
    ui.show('menu');
    playMenuMusic();
  },
  share: async () => {
    const result = await share(ui.shareText());
    if (result === 'copied' || result === 'failed') ui.confirmShare(result);
  },
  toggleMute: () => {
    muted = !muted;
    storage.muted = muted;
    audio.setMuted(muted);
    ui.setMuted(muted);
  },
  setLanguage: (language) => {
    storage.language = language;
    ui.setLanguage(language);
  },
});
let muted = storage.muted;

function randomIndex(): number {
  return Math.floor(Math.random() * 1000);
}

function setPhase(next: Phase): void {
  phase = next;
  phaseTime = 0;
}

function start(): void {
  audio.unlock();
  audio.stopDriving();
  audio.startDriving();
  game = new Game();
  remainder = 0;
  announcer = new Announcer();
  firstJoke = randomIndex();
  ui.hideSign();
  ui.setCountdown(null);
  ui.setHint(isFirstRun);
  ui.setDistance(0);
  ui.setPassed(0);
  ui.show(null);
  setPhase('playing');
}

/** Browsers block sound until the first tap or key press, so this also runs on each of those. */
function playMenuMusic(): void {
  if (phase !== 'menu') return;
  audio.unlock();
  audio.startMenuMusic();
}

function pause(): void {
  if (phase !== 'playing' && phase !== 'countdown') return;
  setPhase('paused');
  audio.suspend();
  ui.setCountdown(null);
  ui.show('paused');
}

function finish(): void {
  const { distance, passed, crashedInto, leftLaneShare } = game;
  const isBest = distance > storage.best;
  if (isBest) storage.best = distance;
  isFirstRun = false;
  const best = Math.max(distance, storage.best);
  ui.setBest(best);
  ui.showResult({
    distance,
    best,
    passed,
    leftLaneShare,
    isBest,
    hitCar: crashedInto?.kind === 'car',
    joke: randomIndex(),
  });
  setPhase('over');
  audio.gameOver();
}

function play(delta: number): void {
  remainder += delta;
  while (remainder >= STEP && !game.crashedInto) {
    game.step();
    remainder -= STEP;
  }
  for (const event of game.takeEvents()) {
    if (event === 'laneChange') audio.whoosh();
    if (event === 'cutOff') audio.horn();
    if (event === 'crash') {
      audio.stopDriving();
      audio.crash();
      remainder = 0;
      setPhase('crashing');
    }
  }
  audio.setSpeed(difficultyAt(game.time));
  ui.setDistance(game.distance);
  ui.setPassed(game.passed);
  if (phaseTime > HINT_SECONDS) ui.setHint(false);

  const message = announcer.update(game.time, game.distance, game.passed);
  if (message) ui.announce(message);
}

/** Behind the menu, the car is stuck next to a convoy while a truck creeps past it. */
const menuVehicle = (kind: Vehicle['kind'], look: number, lane: number, s0: number): Vehicle => ({
  id: look,
  kind,
  lane,
  length: kind === 'car' ? CAR.length : 12 + (look % 3) * 1.8,
  s0,
  t0: 0,
  look,
});
const menuTraffic = [
  ...[-34, -10, 14, 38, 62, 86, 110, 134, 158].map((s, i) => menuVehicle('truck', i, RIGHT, s)),
  menuVehicle('truck', 10, MIDDLE, 22),
  menuVehicle('truck', 16, MIDDLE, 96),
  menuVehicle('car', 1, LEFT, -90),
  menuVehicle('car', 3, LEFT, -25),
  menuVehicle('car', 2, LEFT, 45),
];
/** After this time, the overtaking traffic starts again from the back. */
const MENU_LOOP = 40;

function draw(delta: number): void {
  if (phase === 'menu') {
    const time = menuTime % MENU_LOOP;
    const base = LANE_SPEED[RIGHT];
    scene.render({
      time,
      delta,
      distance: base * time,
      playerX: laneX(MIDDLE),
      traffic: menuTraffic,
      crashAge: null,
      showCar: true,
    });
    return;
  }
  const time = game.time + remainder;
  scene.render({
    time,
    delta,
    distance: playerDistance(time),
    playerX: game.playerX(time),
    traffic: game.traffic,
    crashAge: phase === 'crashing' ? phaseTime : phase === 'over' ? CRASH_TIME : null,
    showCar: phase === 'over',
  });
}

let lastFrame = 0;
function frame(now: number): void {
  const delta = Math.min(MAX_FRAME, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  phaseTime += delta;

  if (phase === 'menu') {
    menuTime += reducedMotion.matches ? 0 : delta;
  } else if (phase === 'playing') {
    play(delta);
  } else if (phase === 'countdown') {
    const left = COUNTDOWN_SECONDS - phaseTime;
    ui.setCountdown(left > 0 ? Math.ceil(left) : null);
    if (left <= 0) setPhase('playing');
  } else if (phase === 'crashing' && phaseTime >= CRASH_TIME) {
    finish();
  }

  draw(delta);
  requestAnimationFrame(frame);
}

ui.setLanguage(isLanguage(storage.language) ? storage.language : detectLanguage(navigator.languages));
ui.setMuted(muted);
ui.setBest(storage.best);

let scene: Scene;
// Truck brands and signs are drawn with this font, so wait for it, but never for long.
await Promise.race([
  Promise.all([document.fonts.load('900 48px Overpass'), document.fonts.load('700 16px Overpass')]),
  new Promise((resolve) => setTimeout(resolve, 2000)),
]).catch(() => {});

try {
  scene = new Scene(canvas, (km) => ui.gantryText(firstJoke + km), () => reducedMotion.matches);
  listenForInput(canvas, {
    onMove: (direction) => {
      if (phase === 'playing') game.move(direction);
    },
    onPause: pause,
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      audio.suspend();
    } else {
      playMenuMusic();
    }
  });
  for (const type of ['pointerup', 'keydown']) window.addEventListener(type, playMenuMusic);
  ui.show('menu');
  // Lets a script drive the car during development. Not part of the published game.
  if (import.meta.env.DEV) Object.assign(window, { ap7: { game: () => game, scene } });
  requestAnimationFrame((now) => {
    lastFrame = now;
    frame(now);
  });
} catch (error) {
  console.error(error);
  ui.showFatal();
}
