// Crafting: what Ash builds from what the Hollow gave up. A campfire is the
// answer to the night — its light repels the wolves and heals whoever stands
// in it. A palisade wall is the answer to a wolf already at the clearing — it
// blocks them while it stands. Pure sim: no DOM, no canvas, no audio in here.
import { RECIPE } from './config.js';

/**
 * Try to build `kind` ('campfire' or 'wall') at Ash's feet, in the direction Ash
 * faces. Returns true and spends the resources on success; returns false, spends
 * nothing and pushes 'deny' when the cost is not met.
 */
export function tryBuild(state, kind, events) {
  const player = state.player;
  const x = player.x + player.facing * 48;
  const y = player.y;
  if (kind === 'campfire') {
    if (player.wood < RECIPE.campfire.wood || player.stone < RECIPE.campfire.stone) {
      events.push('deny');
      return false;
    }
    player.wood -= RECIPE.campfire.wood;
    player.stone -= RECIPE.campfire.stone;
    state.fires.push({ x, y, fuel: RECIPE.campfire.fuel, lightRadius: RECIPE.campfire.lightRadius });
    state.builtCount += 1;
    events.push('build');
    return true;
  }
  if (kind === 'wall') {
    if (player.wood < RECIPE.wall.wood) {
      events.push('deny');
      return false;
    }
    player.wood -= RECIPE.wall.wood;
    state.walls.push({ x, y, hp: RECIPE.wall.hp, maxHp: RECIPE.wall.hp });
    state.builtCount += 1;
    events.push('build');
    return true;
  }
  events.push('deny');
  return false;
}

/** What the craft panel shows for each build: its name, its cost, its key. */
export function craftList() {
  return [
    { kind: 'campfire', name: 'CAMPFIRE', cost: `${RECIPE.campfire.wood}W+${RECIPE.campfire.stone}S`, key: '1' },
    { kind: 'wall', name: 'WALL', cost: `${RECIPE.wall.wood}W`, key: '2' },
  ];
}
