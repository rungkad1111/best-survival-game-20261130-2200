// The game's rules and state, with no drawing and no browser in it: Ash, the
// resource nodes, the campfire and walls, the wolves, the day-night clock,
// hunger and health, win and lose. stepGame() advances one fixed step and
// returns what happened as event strings, so the caller can react (and play
// sounds) without the world knowing about screens or sound. Nothing here
// allocates after createGame returns, except the short-lived event list.
import {
  DAY_LENGTH,
  DAY_SECONDS,
  FIELD,
  NODE,
  NIGHTS_TO_WIN,
  PLAYER,
  RECIPE,
  SCORE,
  STEP,
  WIN_TIME,
  WORLD_GEN,
} from './config.js';
import { createRandom } from './random.js';
import { eatBerry, gatherAction, swingAxe } from './player.js';
import { tryBuild } from './crafting.js';
import { spawnWolvesForNight, updateWolves } from './wolves.js';

/** The day Ash is on: 1 while time is under one full day, 2 after, and so on. */
export function dayNumber(state) {
  return Math.floor(state.time / DAY_LENGTH) + 1;
}

/** True once the sun has set for the current day (75 s in) until the next dawn. */
export function isNight(state) {
  return state.time % DAY_LENGTH >= DAY_SECONDS;
}

/** The score the HUD shows: dawns survived, resources gathered, builds, wolves driven off. */
export function computeScore(state) {
  return (
    state.daysSurvived * SCORE.perDawn +
    state.gathered * SCORE.perGathered +
    state.builtCount * SCORE.perBuild +
    state.wolvesDrivenOff * SCORE.perWolfDrivenOff
  );
}

function distanceToFire(state, x, y) {
  let best = Infinity;
  for (const fire of state.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < best) best = d;
  }
  return best;
}

/** True when Ash stands inside some campfire's light. */
export function inFirelight(state) {
  for (const fire of state.fires) {
    if (Math.hypot(fire.x - state.player.x, fire.y - state.player.y) < fire.lightRadius) return true;
  }
  return false;
}

function scatterNodes(random) {
  const nodes = [];
  const kinds = [];
  for (let i = 0; i < WORLD_GEN.pines; i += 1) kinds.push('pine');
  for (let i = 0; i < WORLD_GEN.boulders; i += 1) kinds.push('boulder');
  for (let i = 0; i < WORLD_GEN.bushes; i += 1) kinds.push('bush');
  for (const kind of kinds) {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      x = 80 + random() * (FIELD.width - 160);
      y = 110 + random() * (FIELD.height - 190);
      // Keep the clearing where Ash wakes up open, so the first minutes read.
      if (Math.hypot(x - 640, y - 400) >= 130) break;
    }
    nodes.push({ kind, x, y, hp: NODE[kind].hp, maxHp: NODE[kind].hp });
  }
  return nodes;
}

/** A fresh game: day 1, daytime, Ash at the clearing with full health and hunger. */
export function createGame(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    random,
    time: 0,
    daysSurvived: 0,
    player: {
      x: 640,
      y: 400,
      hp: PLAYER.maxHp,
      hunger: PLAYER.maxHunger,
      wood: 0,
      stone: 0,
      berries: 0,
      meat: 0,
      facing: 1,
      chopCooldown: 0,
      swingCooldown: 0,
      swingAnim: 0,
      chopAnim: 0,
      moving: false,
    },
    nodes: scatterNodes(random),
    fires: [],
    walls: [],
    wolves: [],
    floaters: [],
    gathered: 0,
    builtCount: 0,
    kills: 0,
    wolvesDrivenOff: 0,
    score: 0,
    screen: 'title',
    announcer: { text: '', timer: 0 },
    ghost: null,
    ghostTimer: 0,
    shake: 0,
    muted: false,
  };
  return state;
}

function announce(state, text, seconds) {
  state.announcer.text = text;
  state.announcer.timer = seconds;
}

/**
 * One fixed step. `input` is a step input (see input.js emptyStepInput); `dt`
 * is STEP in the live loop. Returns the events of this step: 'night', 'dawn',
 * 'bite', 'hit', 'kill', 'deny', 'build', 'fireout', 'win', 'lose', ...
 */
export function stepGame(state, input, dt) {
  const events = [];
  if (state.screen !== 'play') return events;

  const wasNight = isNight(state);
  const wasDay = dayNumber(state);
  state.time += dt;
  const nowNight = isNight(state);
  const nowDay = dayNumber(state);

  // Dawn of a new day: the night is survived, the bushes grow back, the wolves slink away.
  if (wasNight && !nowNight) {
    state.daysSurvived += 1;
    for (const node of state.nodes) if (node.kind === 'bush') node.hp = node.maxHp;
    if (state.wolves.length > 0) {
      state.wolvesDrivenOff += state.wolves.length;
      events.push('drivenoff');
    }
    state.wolves = [];
    events.push('dawn');
    if (state.time < WIN_TIME) announce(state, `DAY ${nowDay} — GATHER BEFORE DARK`, 3);
  }
  // Nightfall: the wolves come.
  if (!wasNight && nowNight) {
    spawnWolvesForNight(state);
    events.push('night');
    announce(state, 'NIGHT FALLS — THE WOLVES COME', 3);
  }
  // Dawn of day 6 is the win: five nights survived.
  if (state.time >= WIN_TIME) {
    state.screen = 'win';
    state.score = computeScore(state);
    events.push('win');
    return events;
  }

  // --- Ash moves ---
  const player = state.player;
  const mx = input.moveX || 0;
  const my = input.moveY || 0;
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  if (len > 0) {
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
    const nx = player.x + (mx / len) * PLAYER.speed * dt;
    const ny = player.y + (my / len) * PLAYER.speed * dt;
    player.x = Math.min(FIELD.width - 24, Math.max(24, nx));
    player.y = Math.min(FIELD.height - 24, Math.max(84, ny));
  }
  if (player.chopCooldown > 0) player.chopCooldown = Math.max(0, player.chopCooldown - dt);
  if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  if (player.swingAnim > 0) player.swingAnim = Math.max(0, player.swingAnim - dt);
  if (player.chopAnim > 0) player.chopAnim = Math.max(0, player.chopAnim - dt);

  // --- Ash acts ---
  if (input.gather) gatherAction(state, events);
  if (input.eat) eatBerry(state, events);
  if (input.swing) swingAxe(state, events);
  if (input.build) {
    const before = state.builtCount;
    if (tryBuild(state, input.build, events)) {
      const kind = input.build;
      state.ghost = {
        kind,
        x: player.x + player.facing * 48,
        y: player.y,
      };
      state.ghostTimer = 0.8;
      if (kind === 'campfire') announce(state, 'CAMPFIRE LIT!', 2);
      void before;
    }
  }

  // --- Hunger, starvation, firelight ---
  const drain = nowNight ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - PLAYER.starveDamagePerSecond * dt);
  } else if (inFirelight(state)) {
    player.hp = Math.min(PLAYER.maxHp, player.hp + PLAYER.healPerSecond * dt);
  }

  // --- The campfires burn down ---
  for (let i = state.fires.length - 1; i >= 0; i -= 1) {
    state.fires[i].fuel -= dt;
    if (state.fires[i].fuel <= 0) {
      state.fires.splice(i, 1);
      events.push('fireout');
    }
  }

  // --- The wolves hunt ---
  updateWolves(state, dt, events);

  // --- Floating numbers rise and fade; the announcer counts down ---
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.announcer.timer > 0) state.announcer.timer = Math.max(0, state.announcer.timer - dt);
  if (state.ghostTimer > 0) {
    state.ghostTimer = Math.max(0, state.ghostTimer - dt);
    if (state.ghostTimer === 0) state.ghost = null;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

  // --- Lose ---
  if (player.hp <= 0) {
    player.hp = 0;
    state.screen = 'lose';
    state.score = computeScore(state);
    events.push('lose');
    return events;
  }

  void wasDay;
  void STEP;
  void RECIPE;
  void distanceToFire;
  void NIGHTS_TO_WIN;
  state.score = computeScore(state);
  return events;
}
