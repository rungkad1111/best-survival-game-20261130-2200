// Ash the Emberkeeper: what Ash does with hands and axe — gather from the Hollow,
// eat to stay alive, and swing the axe at what comes too close. Pure sim: no DOM,
// no canvas, no audio in here, so the headless test can drive it directly.
import { NODE, PLAYER, RECIPE, WOLF } from './config.js';

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1 });
}

function nearestNode(state, range) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.hp <= 0) continue;
    const d = Math.hypot(node.x - player.x, node.y - player.y);
    if (d < range && d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

function nearestFire(state, range) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const fire of state.fires) {
    const d = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (d < range && d < bestDist) {
      best = fire;
      bestDist = d;
    }
  }
  return best;
}

/**
 * One work action (E or click): chop the nearest pine, mine the nearest boulder,
 * pick the nearest berry bush — or, with no node in reach, feed a wood to the
 * nearest campfire to keep it burning. One chop takes PLAYER.chopTime; while the
 * axe is still coming down, further gathers do nothing.
 */
export function gatherAction(state, events) {
  const player = state.player;
  if (player.chopCooldown > 0) return;
  const node = nearestNode(state, PLAYER.gatherRange);
  if (node) {
    player.chopCooldown = PLAYER.chopTime;
    player.chopAnim = 0.35;
    player.facing = node.x >= player.x ? 1 : -1;
    if (node.kind === 'pine') {
      node.hp -= 1;
      player.wood += NODE.pine.wood;
      state.gathered += NODE.pine.wood;
      addFloater(state, node.x, node.y - 30, '+1 WOOD', '#ffb347');
      events.push('chop');
    } else if (node.kind === 'boulder') {
      node.hp -= 1;
      player.stone += NODE.boulder.stone;
      state.gathered += NODE.boulder.stone;
      addFloater(state, node.x, node.y - 30, '+1 STONE', '#c8ccd4');
      events.push('chop');
    } else {
      node.hp = 0;
      player.berries += NODE.bush.berries;
      state.gathered += NODE.bush.berries;
      addFloater(state, node.x, node.y - 30, '+2 BERRIES', '#ff7d8a');
      events.push('pick');
    }
    return;
  }
  const fire = nearestFire(state, PLAYER.gatherRange + 20);
  if (fire && player.wood > 0 && fire.fuel < RECIPE.campfire.maxFuel) {
    player.chopCooldown = PLAYER.chopTime;
    player.wood -= 1;
    fire.fuel = Math.min(RECIPE.campfire.maxFuel, fire.fuel + RECIPE.campfire.fuelPerWood);
    addFloater(state, fire.x, fire.y - 44, '+20s FUEL', '#ffd76a');
    events.push('refuel');
  }
}

/** Eat one berry (F): +25 hunger, but never past full — a full belly wastes nothing. */
export function eatBerry(state, events) {
  const player = state.player;
  if (player.berries <= 0) return;
  if (player.hunger >= PLAYER.maxHunger) return;
  player.berries -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 25);
  addFloater(state, player.x, player.y - 34, '+25', '#7fd08a');
  events.push('eat');
}

/** Eat one cooked wolf meat: +30 hunger. The axe earns the meal. */
export function eatMeat(state, events) {
  const player = state.player;
  if (player.meat <= 0) return;
  if (player.hunger >= PLAYER.maxHunger) return;
  player.meat -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 30);
  addFloater(state, player.x, player.y - 34, '+30', '#7fd08a');
  events.push('eat');
}

/**
 * One axe swing (Space): every wolf inside the axe's reach takes a hit, is knocked
 * back and flashes; a wolf at zero health dies and drops a meat. One swing takes
 * PLAYER.swingCooldown before the next can land.
 */
export function swingAxe(state, events) {
  const player = state.player;
  if (player.swingCooldown > 0) return;
  player.swingCooldown = PLAYER.swingCooldown;
  player.swingAnim = 0.25;
  let hitAny = false;
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.axeRange) continue;
    hitAny = true;
    wolf.hp -= PLAYER.axeDamage;
    wolf.flash = 0.3;
    const push = d > 0.01 ? WOLF.knockback / d : WOLF.knockback;
    wolf.x += dx * push;
    wolf.y += dy * push;
    addFloater(state, wolf.x, wolf.y - 26, '-10', '#ffffff');
    if (wolf.hp <= 0) {
      state.wolves.splice(i, 1);
      player.meat += 1;
      state.kills += 1;
      state.wolvesDrivenOff += 1;
      addFloater(state, wolf.x, wolf.y - 44, '+1 MEAT', '#ff9a3d');
      events.push('kill');
    } else {
      events.push('hit');
    }
  }
  if (hitAny) events.push('swing');
}
