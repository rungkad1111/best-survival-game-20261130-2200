// The screenshot scenes behind ?shot=cover|night|build|title. Each one sets a real
// game state (the same state the loop plays) and then runs it forward a fixed
// number of steps with no input, so the frame is what a short game really looks
// like and the same seed always gives the same frame. Names and numbers follow
// the design: cover is day 2 at the campfire, night is the first wolf night,
// build is the campfire being placed, title is the title screen over the dusk
// clearing.
import { STEP } from './config.js';
import { computeScore, stepGame } from './world.js';
import { emptyStepInput } from './input.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestPineTo(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.kind !== 'pine' || node.hp <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

function makeWolf(x, y, circleDir) {
  return {
    x,
    y,
    hp: 30,
    maxHp: 30,
    state: 'approach',
    attackCooldown: 0,
    flash: 0,
    growlTimer: 5,
    circleDir: circleDir || 1,
  };
}

function stageCover(state) {
  state.screen = 'play';
  state.time = 120 + 12;
  state.daysSurvived = 1;
  const player = state.player;
  player.hp = 87;
  player.hunger = 64;
  player.wood = 8;
  player.stone = 5;
  player.berries = 4;
  player.meat = 1;
  player.chopCooldown = 0;
  player.swingCooldown = 0;
  state.fires = [{ x: 700, y: 440, fuel: 52, lightRadius: 170 }];
  state.walls = [{ x: 776, y: 472, hp: 30, maxHp: 30 }];
  const pine = nearestPineTo(state, 560, 400);
  pine.hp = 1;
  player.x = pine.x + 40;
  player.y = pine.y + 5;
  player.facing = pine.x >= player.x ? 1 : -1;
  player.chopAnim = 0.35;
  state.wolves = [makeWolf(950, 200, 1)];
  state.gathered = 32;
  state.builtCount = 2;
  state.wolvesDrivenOff = 1;
  state.score = computeScore(state);
  state.announcer = { text: 'DAY 2 — GATHER BEFORE DARK', timer: 3 };
  for (let i = 0; i < 30; i += 1) stepGame(state, emptyStepInput(), STEP);
  return { screen: SCREEN_PLAY, best: 219 };
}

function stageNight(state) {
  state.screen = 'play';
  state.time = 75 + 18;
  state.daysSurvived = 0;
  const player = state.player;
  player.hp = 76;
  player.hunger = 52;
  player.x = 640;
  player.y = 440;
  player.wood = 3;
  player.stone = 1;
  player.berries = 2;
  player.meat = 0;
  state.fires = [{ x: 640, y: 440, fuel: 44, lightRadius: 170 }];
  const wolfA = makeWolf(640 + 185, 440 - 40, 1);
  wolfA.state = 'circle';
  const wolfB = makeWolf(640 - 180, 440 + 60, -1);
  wolfB.state = 'circle';
  state.wolves = [wolfA, wolfB];
  state.gathered = 14;
  state.builtCount = 1;
  state.wolvesDrivenOff = 0;
  state.score = computeScore(state);
  state.announcer = { text: 'NIGHT FALLS — THE WOLVES COME', timer: 3 };
  for (let i = 0; i < 40; i += 1) stepGame(state, emptyStepInput(), STEP);
  return { screen: SCREEN_PLAY, best: 219 };
}

function stageBuild(state) {
  state.screen = 'play';
  state.time = 28;
  state.daysSurvived = 0;
  const player = state.player;
  player.hp = 100;
  player.hunger = 88;
  player.wood = 9;
  player.stone = 4;
  player.berries = 2;
  player.meat = 0;
  state.walls = [{ x: 700, y: 470, hp: 30, maxHp: 30 }];
  state.ghost = { kind: 'campfire', x: 604, y: 428 };
  state.ghostTimer = 999;
  const pine = nearestPineTo(state, 520, 400);
  pine.hp = 2;
  player.x = pine.x + 40;
  player.y = pine.y + 5;
  player.facing = pine.x >= player.x ? 1 : -1;
  player.chopAnim = 0.35;
  state.gathered = 11;
  state.builtCount = 1;
  state.wolvesDrivenOff = 0;
  state.score = computeScore(state);
  state.announcer = { text: 'DAY 1 — GATHER BEFORE DARK', timer: 3 };
  for (let i = 0; i < 20; i += 1) stepGame(state, emptyStepInput(), STEP);
  return { screen: SCREEN_PLAY, best: 219 };
}

function stageTitle(state) {
  state.screen = 'title';
  state.time = 55;
  // The fire and Ash stand clear of the title panel (which spans x 260..1020,
  // y ~200..520), so nothing shows through it.
  state.player.x = 990;
  state.player.y = 580;
  state.fires = [{ x: 1080, y: 610, fuel: 60, lightRadius: 170 }];
  return { screen: SCREEN_TITLE, best: 219 };
}

/**
 * Set `state` to the named scene (cover, night, build or title; any other name
 * is the title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  if (name === 'cover') return stageCover(state);
  if (name === 'night') return stageNight(state);
  if (name === 'build') return stageBuild(state);
  return stageTitle(state);
}
