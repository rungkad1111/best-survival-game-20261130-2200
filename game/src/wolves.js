// The Hollow Wolves: what hunts Ash after dark. They spawn at the treeline when
// night falls, chase Ash, circle just outside a campfire's light instead of
// entering it, and chew through a palisade wall that stands between them and
// their prey. Pure sim: no DOM, no canvas, no audio in here.
import { FIELD, WOLF } from './config.js';
import { dayNumber } from './world.js';

/** How many wolves the night brings: 1, 1, 2, 2, 3 across the five nights. */
export function wolvesForNight(day) {
  return 1 + Math.floor((day - 1) / 2);
}

function makeWolf(x, y, random) {
  return {
    x,
    y,
    hp: WOLF.hp,
    maxHp: WOLF.hp,
    state: 'approach',
    attackCooldown: 0,
    flash: 0,
    growlTimer: 3 + random() * 4,
    circleDir: random() < 0.5 ? -1 : 1,
  };
}

/** Nightfall's pack, spawned at the treeline around the clearing. */
export function spawnWolvesForNight(state) {
  const count = wolvesForNight(dayNumber(state));
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const x = Math.min(FIELD.width - 30, Math.max(30, 640 + Math.cos(angle) * 520));
    const y = Math.min(FIELD.height - 30, Math.max(90, 360 + Math.sin(angle) * 520));
    state.wolves.push(makeWolf(x, y, state.random));
  }
}

function nearestFire(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const fire of state.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestDist) {
      best = fire;
      bestDist = d;
    }
  }
  return { fire: best, dist: bestDist };
}

function wallAt(state, x, y, radius) {
  for (const wall of state.walls) {
    if (Math.hypot(wall.x - x, wall.y - y) < radius) return wall;
  }
  return null;
}

/** Advance every wolf one fixed step: chase, circle the firelight, bite, chew walls. */
export function updateWolves(state, dt, events) {
  const player = state.player;
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    if (wolf.flash > 0) wolf.flash = Math.max(0, wolf.flash - dt);
    if (wolf.attackCooldown > 0) wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
    if (wolf.growlTimer > 0) {
      wolf.growlTimer -= dt;
      if (wolf.growlTimer <= 0) {
        wolf.growlTimer = 4 + state.random() * 4;
        events.push('growl');
      }
    }

    const { fire, dist: distToFire } = nearestFire(state, wolf.x, wolf.y);
    // The circle band is wider than the orbit itself, so a wolf riding the edge
    // stays circling instead of flickering back to the chase.
    const inLight = fire !== null && distToFire < fire.lightRadius + WOLF.circleOffset + 30;

    if (inLight) {
      // Inside the light's edge a wolf will not enter: it circles the glow, waiting.
      wolf.state = 'circle';
      const angle = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
      const targetRadius = fire.lightRadius + WOLF.circleOffset;
      const radial = targetRadius - distToFire;
      const step = WOLF.speed * 0.8 * dt;
      const tx = Math.cos(angle) * radial;
      const ty = Math.sin(angle) * radial;
      const px = -Math.sin(angle) * wolf.circleDir * step;
      const py = Math.cos(angle) * wolf.circleDir * step;
      wolf.x += tx * 0.4 + px;
      wolf.y += ty * 0.4 + py;
      continue;
    }

    // Out in the dark: run Ash down.
    wolf.state = 'approach';
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      const step = WOLF.speed * dt;
      const nx = wolf.x + (dx / dist) * step;
      const ny = wolf.y + (dy / dist) * step;
      const wall = wallAt(state, nx, ny, 34);
      if (wall) {
        // A wall buys time, not safety: the wolf stops and chews it down.
        if (wolf.attackCooldown <= 0) {
          wall.hp -= 5;
          wolf.attackCooldown = WOLF.biteCooldown;
          events.push('chew');
          if (wall.hp <= 0) {
            state.walls.splice(state.walls.indexOf(wall), 1);
            events.push('walldown');
          }
        }
      } else {
        wolf.x = nx;
        wolf.y = ny;
      }
    }
    // Close enough to bite: -12 health, then a second to wind up again.
    if (Math.hypot(player.x - wolf.x, player.y - wolf.y) < WOLF.biteRange && wolf.attackCooldown <= 0) {
      player.hp = Math.max(0, player.hp - WOLF.biteDamage);
      wolf.attackCooldown = WOLF.biteCooldown;
      state.shake = 0.3;
      state.floaters.push({ x: player.x, y: player.y - 34, text: '-12', color: '#ff6b5e', life: 1.1 });
      events.push('bite');
    }
  }
}
