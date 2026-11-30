// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, win and lose.
//
// ?seed=N fixes the Hollow's layout. ?shot=cover|night|build|title (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER_NAME, STEP } from './config.js';
import { createGame, stepGame } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  isMuted,
  playBite,
  playBuild,
  playChop,
  playDawn,
  playDeny,
  playEat,
  playGrowl,
  playHit,
  playIgnite,
  playKill,
  playPickup,
  setMuted,
  unlockAudio,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createGame(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** One event name from the sim, one sound. */
function playEvent(event) {
  if (event === 'chop') playChop();
  else if (event === 'pick' || event === 'refuel') playPickup();
  else if (event === 'growl') playGrowl();
  else if (event === 'bite') playBite();
  else if (event === 'hit' || event === 'swing') playHit();
  else if (event === 'kill') playKill();
  else if (event === 'build') playBuild();
  else if (event === 'eat') playEat();
  else if (event === 'deny') playDeny();
  else if (event === 'dawn') playDawn();
  else if (event === 'night') playIgnite();
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each bite.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createGame(Math.floor(Math.random() * 4294967296));
    Object.assign(state, fresh);
    state.screen = 'play';
    accumulator = 0;
    screen = SCREEN_PLAY;
    unlockAudio();
    announce(`Playing. ${PLAYER_NAME}. Survive 5 nights.`);
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(won ? `You survived the Hollow Night. Score ${state.score}. Best ${best}.` : `The Hollow keeps you. Score ${state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      setMuted(!isMuted());
      announce(isMuted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      state.screen = 'pause';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      state.screen = 'play';
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      state.time += STEP;
      return;
    }
    const stepInput = input.stepInput();
    const events = stepGame(state, stepInput, STEP);
    for (const event of events) playEvent(event);
    if (events.includes('win')) endGame(true);
    else if (events.includes('lose')) endGame(false);
    else if (events.includes('bite')) announce(`Bitten. Health ${Math.ceil(state.player.hp)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      state.screen = 'pause';
      announce('Paused.');
    }
  });

  announce('Last Ember. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
