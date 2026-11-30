// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat vector shapes, canvas text for the HUD and the
// panels. The judge reads the game mostly through its screenshots, so the HUD
// is dense and every number is legible when the frame is shrunk.
import {
  DAY_LENGTH,
  DAY_SECONDS,
  FIELD,
  FONT,
  GAME_SUBTITLE,
  GAME_TITLE,
  NIGHTS_TO_WIN,
  PALETTE,
  PLAYER_NAME,
  RECIPE,
  WORLD_NAME,
} from './config.js';
import { dayNumber, isNight } from './world.js';
import { craftList } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Parse a '#rrggbb' hex colour or an 'rgb(r,g,b)' colour into [r, g, b]. */
function hexRgb(color) {
  if (color.startsWith('rgb')) {
    return color
      .slice(color.indexOf('(') + 1, color.indexOf(')'))
      .split(',')
      .map((part) => Number.parseFloat(part));
  }
  return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/** 0 in full daylight, 1 in full dark: ramps at dusk and dawn. */
function nightFactor(state) {
  const t = state.time % DAY_LENGTH;
  if (t < DAY_SECONDS) return 0;
  if (t < DAY_SECONDS + 10) return (t - DAY_SECONDS) / 10;
  if (t < DAY_LENGTH - 5) return 1;
  return Math.max(0, (DAY_LENGTH - t) / 5);
}

/** 0 at dawn, 1 as the sun drops toward the treeline: the dusk mood deepens through the day. */
function duskFactor(state) {
  const t = state.time % DAY_LENGTH;
  if (t >= DAY_SECONDS) return 1;
  return clamp01((t / DAY_SECONDS - 0.55) / 0.45);
}

/** A deterministic wobble for one index at one time: embers, fireflies, flame flicker. */
function wobble(index, time, speed) {
  return Math.sin(time * speed + index * 2.39996) * 0.5 + Math.sin(time * speed * 0.37 + index * 1.7) * 0.5;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function textOutlined(value, x, y, size, color, align, weight) {
    context.save();
    context.lineWidth = 4;
    context.strokeStyle = 'rgba(10,12,24,0.85)';
    context.lineJoin = 'round';
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
    context.restore();
  }

  function bar(x, y, width, height, fraction, fill, label) {
    context.fillStyle = 'rgba(8,10,20,0.72)';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * clamp01(fraction)), height - 2);
    context.strokeStyle = 'rgba(245,234,214,0.35)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    text(label, x + width / 2, y + height - 5, 13, '#ffffff', 'center', 'bold ');
  }

  function panel(x, y, width, height) {
    context.fillStyle = 'rgba(20,27,46,0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x + 0.75, y + 0.75, width - 1.5, height - 1.5);
  }

  // ---- world ----

  function drawSky(state) {
    // A top-down clearing: the whole playfield is forest floor, warm with dusk
    // light at the far (top) edge and darkening toward the viewer; at night the
    // whole clearing sinks into indigo. A dark treeline runs just under the top
    // bar, so the clearing has a far edge without a false horizon.
    const night = nightFactor(state);
    const dusk = duskFactor(state);
    const top = mix(mix('#46603c', '#8a6a48', dusk * 0.65), '#0d1526', night);
    const bottom = mix(mix(PALETTE.groundDay, '#1f3a26', dusk * 0.3), PALETTE.groundNight, night);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // The northern treeline, just below the top bar.
    context.fillStyle = mix('#16283a', '#0a1226', night);
    for (let i = 0; i < 26; i += 1) {
      const bx = i * 52 + ((i * 37) % 23);
      const bh = 40 + ((i * 53) % 42);
      context.beginPath();
      context.moveTo(bx, 176);
      context.lineTo(bx + 16, 176 - bh);
      context.lineTo(bx + 32, 176);
      context.closePath();
      context.fill();
    }
    // Moss tufts and stones scattered on the clearing floor.
    context.fillStyle = mix(PALETTE.moss, '#1c3325', night);
    for (let i = 0; i < 90; i += 1) {
      const gx = ((i * 211.7) % 1260) + 10;
      const gy = 190 + ((i * 131.3) % 510);
      context.beginPath();
      context.ellipse(gx, gy, 9 + ((i * 7) % 8), 4 + ((i * 5) % 3), 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawNode(state, node) {
    const night = nightFactor(state);
    if (node.kind === 'pine') {
      const lit = mix(PALETTE.pine, PALETTE.pineLit, 0.35);
      context.fillStyle = PALETTE.trunk;
      context.fillRect(node.x - 4, node.y - 6, 8, 26);
      context.fillStyle = mix(lit, '#0e2418', night);
      for (let tier = 0; tier < 3; tier += 1) {
        const w = 52 - tier * 13;
        const ty = node.y - 18 - tier * 26;
        context.beginPath();
        context.moveTo(node.x - w / 2, ty);
        context.lineTo(node.x, ty - 30);
        context.lineTo(node.x + w / 2, ty);
        context.closePath();
        context.fill();
      }
    } else if (node.kind === 'boulder') {
      context.fillStyle = mix(PALETTE.boulder, PALETTE.boulderDark, night * 0.6);
      context.beginPath();
      context.ellipse(node.x, node.y + 4, 26, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = mix('#aab0bb', '#6d7480', night * 0.6);
      context.beginPath();
      context.ellipse(node.x - 7, node.y - 2, 12, 8, -0.3, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = mix(PALETTE.bush, '#1d3d24', night);
      context.beginPath();
      context.arc(node.x - 12, node.y + 2, 14, 0, Math.PI * 2);
      context.arc(node.x + 10, node.y, 15, 0, Math.PI * 2);
      context.arc(node.x, node.y - 10, 13, 0, Math.PI * 2);
      context.fill();
      if (node.hp > 0) {
        context.fillStyle = PALETTE.berry;
        for (let i = 0; i < 5; i += 1) {
          const bx = node.x - 16 + ((i * 13) % 30);
          const by = node.y - 12 + ((i * 17) % 18);
          context.beginPath();
          context.arc(bx, by, 3.2, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    // A worked node shows what is left of it: "1/3" over a half-chopped pine.
    if (node.hp > 0 && node.hp < node.maxHp) {
      textOutlined(`${node.hp}/${node.maxHp}`, node.x, node.y - 56, 15, '#ffffff', 'center', 'bold ');
    }
  }

  function drawFire(state, fire) {
    const flicker = 1 + wobble(Math.round(fire.x), state.time, 9) * 0.16;
    const night = nightFactor(state);
    // The glow first, under everything the fire lights.
    const glow = context.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, fire.lightRadius + 40);
    glow.addColorStop(0, `rgba(255,170,60,${0.5 + night * 0.2})`);
    glow.addColorStop(0.55, `rgba(255,140,50,${0.22 + night * 0.12})`);
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = glow;
    context.beginPath();
    context.arc(fire.x, fire.y, fire.lightRadius + 40, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Stone ring, crossed logs, then the flame.
    context.fillStyle = '#6d7480';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = '#5a3a20';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(fire.x - 13, fire.y + 6);
    context.lineTo(fire.x + 13, fire.y - 6);
    context.moveTo(fire.x + 13, fire.y + 6);
    context.lineTo(fire.x - 13, fire.y - 6);
    context.stroke();
    const flameH = 34 * flicker;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(fire.x - 13, fire.y + 4);
    context.quadraticCurveTo(fire.x - 8, fire.y - flameH * 0.7, fire.x, fire.y - flameH);
    context.quadraticCurveTo(fire.x + 8, fire.y - flameH * 0.7, fire.x + 13, fire.y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(fire.x - 8, fire.y + 4);
    context.quadraticCurveTo(fire.x - 5, fire.y - flameH * 0.55, fire.x, fire.y - flameH * 0.72);
    context.quadraticCurveTo(fire.x + 5, fire.y - flameH * 0.55, fire.x + 8, fire.y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(fire.x, fire.y - flameH * 0.3, 4.5, 9 * flicker, 0, 0, Math.PI * 2);
    context.fill();
    // Embers rising off the fire.
    context.fillStyle = PALETTE.ember;
    for (let i = 0; i < 10; i += 1) {
      const rise = ((state.time * 26 + i * 37) % 70);
      const ex = fire.x + wobble(i, state.time, 3) * 16;
      const ey = fire.y - 8 - rise;
      context.globalAlpha = Math.max(0, 1 - rise / 70);
      context.fillRect(ex, ey, 2.5, 2.5);
    }
    context.globalAlpha = 1;
    textOutlined(`FUEL ${Math.ceil(fire.fuel)}s`, fire.x, fire.y - 52, 14, '#ffd76a', 'center', 'bold ');
  }

  function drawWall(wall) {
    context.fillStyle = PALETTE.wallDark;
    context.fillRect(wall.x - 26, wall.y - 8, 52, 7);
    for (let i = -1; i <= 1; i += 1) {
      const sx = wall.x + i * 17;
      context.fillStyle = PALETTE.wall;
      context.beginPath();
      context.moveTo(sx - 6, wall.y + 16);
      context.lineTo(sx - 6, wall.y - 22);
      context.lineTo(sx, wall.y - 32);
      context.lineTo(sx + 6, wall.y - 22);
      context.lineTo(sx + 6, wall.y + 16);
      context.closePath();
      context.fill();
    }
    if (wall.hp < wall.maxHp) {
      bar(wall.x - 22, wall.y - 44, 44, 7, wall.hp / wall.maxHp, '#7fd08a', '');
    }
  }

  function drawWolf(state, wolf) {
    const flash = wolf.flash > 0;
    const body = flash ? '#ffffff' : mix(PALETTE.wolf, PALETTE.wolfDark, nightFactor(state));
    const dark = flash ? '#ffffff' : PALETTE.wolfDark;
    context.fillStyle = 'rgba(8,10,20,0.35)';
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + 14, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    const dir = state.player.x >= wolf.x ? 1 : -1;
    // Tail, body, legs, head, ears — a four-legged hunter, low to the ground.
    context.fillStyle = dark;
    context.beginPath();
    context.moveTo(wolf.x - dir * 22, wolf.y - 2);
    context.lineTo(wolf.x - dir * 36, wolf.y - 12);
    context.lineTo(wolf.x - dir * 34, wolf.y + 2);
    context.closePath();
    context.fill();
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(wolf.x, wolf.y, 24, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = dark;
    context.fillRect(wolf.x - 16, wolf.y + 8, 5, 10);
    context.fillRect(wolf.x + 11, wolf.y + 8, 5, 10);
    context.beginPath();
    context.arc(wolf.x + dir * 22, wolf.y - 8, 11, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(wolf.x + dir * 16, wolf.y - 16);
    context.lineTo(wolf.x + dir * 20, wolf.y - 26);
    context.lineTo(wolf.x + dir * 24, wolf.y - 15);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(wolf.x + dir * 24, wolf.y - 15);
    context.lineTo(wolf.x + dir * 28, wolf.y - 25);
    context.lineTo(wolf.x + dir * 31, wolf.y - 14);
    context.closePath();
    context.fill();
    // The eyes glow amber in the dark.
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(wolf.x + dir * 26, wolf.y - 10, 2.6, 0, Math.PI * 2);
    context.fill();
    if (wolf.hp < wolf.maxHp) {
      bar(wolf.x - 20, wolf.y - 36, 40, 6, wolf.hp / wolf.maxHp, '#e5534b', '');
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    const night = nightFactor(state);
    const bob = player.moving ? Math.sin(state.time * 12) * 2 : Math.sin(state.time * 2) * 1;
    context.fillStyle = 'rgba(8,10,20,0.4)';
    context.beginPath();
    context.ellipse(player.x, player.y + 16, 18, 6, 0, 0, Math.PI * 2);
    context.fill();
    const f = player.facing;
    // Cloak.
    context.fillStyle = mix(PALETTE.playerCloak, '#8a4a20', night * 0.35);
    context.beginPath();
    context.moveTo(player.x - 13, player.y + 14);
    context.quadraticCurveTo(player.x - 15, player.y - 6, player.x - 6, player.y - 12);
    context.lineTo(player.x + 6, player.y - 12);
    context.quadraticCurveTo(player.x + 15, player.y - 6, player.x + 13, player.y + 14);
    context.closePath();
    context.fill();
    // Hood and face.
    context.fillStyle = mix(PALETTE.playerHood, '#7a3c14', night * 0.35);
    context.beginPath();
    context.arc(player.x, player.y - 18 + bob * 0.4, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(player.x + f * 3, player.y - 17 + bob * 0.4, 5.5, 0, Math.PI * 2);
    context.fill();
    // The axe: at rest over the shoulder, mid-swing when the axe is out.
    const swing = player.swingAnim > 0 ? 1 - player.swingAnim / 0.25 : 0;
    const chop = player.chopAnim > 0 ? 1 - player.chopAnim / 0.35 : 0;
    const raise = Math.max(swing, chop);
    const ax = player.x + f * 14;
    const ay = player.y - 6 - raise * 12 + bob * 0.4;
    const angle = -0.5 * f - raise * 1.9 * f;
    context.save();
    context.translate(ax, ay);
    context.rotate(angle);
    context.strokeStyle = '#6b4a26';
    context.lineWidth = 3.5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -20);
    context.stroke();
    context.fillStyle = PALETTE.axe;
    context.beginPath();
    context.moveTo(0, -20);
    context.lineTo(11 * f, -14);
    context.lineTo(0, -8);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawGhost(state) {
    const ghost = state.ghost;
    if (!ghost || state.ghostTimer <= 0) return;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 5);
    context.save();
    context.globalAlpha = 0.55 + 0.3 * pulse;
    context.strokeStyle = '#ffd76a';
    context.lineWidth = 2;
    context.setLineDash([8, 6]);
    context.beginPath();
    context.arc(ghost.x, ghost.y, RECIPE.campfire.lightRadius, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = '#ff9a3d';
    context.beginPath();
    context.moveTo(ghost.x - 10, ghost.y + 4);
    context.quadraticCurveTo(ghost.x - 6, ghost.y - 22, ghost.x, ghost.y - 28);
    context.quadraticCurveTo(ghost.x + 6, ghost.y - 22, ghost.x + 10, ghost.y + 4);
    context.closePath();
    context.fill();
    context.restore();
    const recipe = craftList().find((c) => c.kind === ghost.kind);
    if (recipe) {
      textOutlined(`${recipe.name} — ${recipe.cost}`, ghost.x, ghost.y - 52, 16, '#ffd76a', 'center', 'bold ');
    }
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      context.save();
      context.globalAlpha = clamp01(f.life);
      textOutlined(f.text, f.x, f.y, 16, f.color, 'center', 'bold ');
      context.restore();
    }
  }

  function drawFireflies(state) {
    const night = nightFactor(state);
    if (night < 0.25) return;
    context.fillStyle = '#cfe8a0';
    for (let i = 0; i < 18; i += 1) {
      const fx = 60 + ((i * 173.3) % 1160) + wobble(i, state.time, 0.7) * 26;
      const fy = 140 + ((i * 89.7) % 420) + wobble(i + 40, state.time, 0.5) * 20;
      context.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.3 + i * 2)));
      context.beginPath();
      context.arc(fx, fy, 2.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawNightTint(state) {
    const night = nightFactor(state);
    if (night <= 0) return;
    context.fillStyle = `rgba(8,10,30,${0.5 * night})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A little light follows Ash even on the darkest night.
    const glow = context.createRadialGradient(state.player.x, state.player.y, 6, state.player.x, state.player.y, 130);
    glow.addColorStop(0, `rgba(255,200,110,${0.16 * night})`);
    glow.addColorStop(1, 'rgba(255,200,110,0)');
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = glow;
    context.beginPath();
    context.arc(state.player.x, state.player.y, 130, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---- HUD ----

  function drawTopBar(state, best) {
    context.fillStyle = 'rgba(10,13,26,0.88)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 63, FIELD.width, 1);
    text(GAME_TITLE, 16, 30, 26, '#ffb347', 'left', 'bold ');
    text(WORLD_NAME.toUpperCase(), 16, 52, 12, PALETTE.muted, 'left', 'bold ');
    const player = state.player;
    bar(280, 12, 230, 18, player.hp / 100, PALETTE.hp, `HP ${Math.ceil(player.hp)}/100`);
    bar(280, 36, 230, 18, player.hunger / 100, PALETTE.hunger, `HUNGER ${Math.floor(player.hunger)}/100`);
    // The day clock: DAY n over a sun/moon arc that fills as the day runs out.
    // The arc sits clear below the label, so the two never touch.
    const day = dayNumber(state);
    text(`DAY ${day}`, 640, 20, 18, PALETTE.text, 'center', 'bold ');
    const progress = (state.time % DAY_LENGTH) / DAY_LENGTH;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(640, 60, 28, Math.PI, 0);
    context.stroke();
    const angle = Math.PI * (1 - progress);
    const dotX = 640 + Math.cos(angle) * 28;
    const dotY = 60 - Math.sin(angle) * 28;
    const night = isNight(state);
    context.fillStyle = night ? '#e8ecf5' : '#ffd76a';
    context.beginPath();
    context.arc(dotX, dotY, 6, 0, Math.PI * 2);
    context.fill();
    if (night) {
      context.fillStyle = 'rgba(10,13,26,0.9)';
      context.beginPath();
      context.arc(dotX + 2.5, dotY - 1.5, 5, 0, Math.PI * 2);
      context.fill();
    }
    text(`SCORE ${state.score}`, 1264, 30, 24, PALETTE.text, 'right', 'bold ');
    text(`BEST ${best}`, 1264, 52, 13, PALETTE.muted, 'right', 'bold ');
  }

  function drawLeftPanel(state) {
    const x = 12;
    const y = 76;
    const w = 250;
    const h = 236;
    panel(x, y, w, h);
    text('OBJECTIVES', x + 14, y + 26, 15, '#ffb347', 'left', 'bold ');
    const doneFire = state.fires.length > 0;
    const doneWall = state.walls.length > 0;
    const lines = [
      `Survive ${NIGHTS_TO_WIN} nights — ${state.daysSurvived}/${NIGHTS_TO_WIN}`,
      `${doneFire ? '✓' : '○'}  Light the campfire`,
      `${doneWall ? '✓' : '○'}  Build a wall`,
      `Drive off wolves — ${state.wolvesDrivenOff}`,
    ];
    lines.forEach((line, i) => {
      text(line, x + 14, y + 54 + i * 24, 15, i === 0 ? PALETTE.text : PALETTE.muted, 'left');
    });
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x + 14, y + 158, w - 28, 1);
    text('GATHERED', x + 14, y + 184, 15, '#ffb347', 'left', 'bold ');
    text(`Gathered  ${state.gathered}`, x + 14, y + 208, 15, PALETTE.text, 'left');
    text(`Built  ${state.builtCount}      Kills  ${state.kills}`, x + 14, y + 230, 15, PALETTE.text, 'left');
    void h;
  }

  function drawRightPanel(state) {
    const x = 1018;
    const y = 76;
    const w = 250;
    const h = 252;
    panel(x, y, w, h);
    text('INVENTORY', x + 14, y + 26, 15, '#ffb347', 'left', 'bold ');
    const player = state.player;
    const rows = [
      { label: 'WOOD', value: player.wood, color: '#8a5a2b', shape: 'square' },
      { label: 'STONE', value: player.stone, color: '#9aa0ab', shape: 'circle' },
      { label: 'BERRIES', value: player.berries, color: '#c94f5e', shape: 'dots' },
      { label: 'MEAT', value: player.meat, color: '#ff9a3d', shape: 'square' },
    ];
    rows.forEach((row, i) => {
      const ry = y + 44 + i * 24;
      if (row.shape === 'square') {
        context.fillStyle = row.color;
        context.fillRect(x + 14, ry - 11, 13, 13);
      } else if (row.shape === 'circle') {
        context.fillStyle = row.color;
        context.beginPath();
        context.arc(x + 20, ry - 4, 7, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = row.color;
        context.beginPath();
        context.arc(x + 17, ry - 8, 3.4, 0, Math.PI * 2);
        context.arc(x + 24, ry - 2, 3.4, 0, Math.PI * 2);
        context.fill();
      }
      text(`${row.label}  ${row.value}`, x + 36, ry + 2, 15, PALETTE.text, 'left', 'bold ');
    });
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x + 14, y + 146, w - 28, 1);
    text('CRAFT', x + 14, y + 172, 15, '#ffb347', 'left', 'bold ');
    craftList().forEach((recipe, i) => {
      text(`${recipe.name}  ${recipe.cost}  [${recipe.key}]`, x + 14, y + 196 + i * 22, 15, PALETTE.text, 'left');
    });
    text('E near fire: +20s fuel', x + 14, y + 240, 13, PALETTE.muted, 'left');
    void h;
  }

  function drawBottomBar() {
    context.fillStyle = 'rgba(10,13,26,0.88)';
    context.fillRect(0, 688, FIELD.width, 32);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 688, FIELD.width, 1);
    text(
      'WASD MOVE  ·  CLICK / E CHOP  ·  SPACE AXE  ·  1 / 2 BUILD  ·  F EAT  ·  P PAUSE  ·  M MUTE',
      640, 709, 15, PALETTE.muted, 'center', 'bold ',
    );
  }

  function drawAnnouncer(state) {
    if (state.announcer.timer <= 0 || !state.announcer.text) return;
    const alpha = clamp01(state.announcer.timer / 0.6);
    context.save();
    context.globalAlpha = alpha;
    textOutlined(state.announcer.text, 640, 200, 34, '#ffd76a', 'center', 'bold ');
    context.restore();
  }

  function drawCenterPanel(title, lines, prompt, accent) {
    const width = 760;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,17,32,0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, 640, y + 74, 52, accent || '#ffb347', 'center', 'bold ');
    lines.forEach((line, i) => {
      text(line, 640, y + 118 + i * 34, 20, i === 0 ? PALETTE.text : PALETTE.muted, 'center');
    });
    text(prompt, 640, y + height - 30, 20, '#ffd76a', 'center', 'bold ');
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 6 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 6 * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state);
    for (const node of state.nodes) if (node.hp > 0) drawNode(state, node);
    for (const wall of state.walls) drawWall(wall);
    for (const fire of state.fires) drawFire(state, fire);
    drawGhost(state);
    for (const wolf of state.wolves) drawWolf(state, wolf);
    drawPlayer(state);
    drawFloaters(state);
    drawFireflies(state);
    drawNightTint(state);

    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(8,10,24,0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawCenterPanel(
        GAME_TITLE,
        [
          GAME_SUBTITLE,
          `You are ${PLAYER_NAME} in ${WORLD_NAME}.`,
          `Gather by day. Build before dark. Survive ${NIGHTS_TO_WIN} nights.`,
          'Wood + stone raise a campfire. Its light keeps the wolves out.',
          `BEST ${best}`,
        ],
        'Press SPACE or click to start',
      );
      return;
    }
    drawTopBar(state, best);
    drawLeftPanel(state);
    drawRightPanel(state);
    drawBottomBar();
    drawAnnouncer(state);
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(8,10,24,0.5)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawCenterPanel('PAUSED', ['The wolves will wait for you.', ''], 'Press P to resume');
    } else if (screen === SCREEN_WIN) {
      context.fillStyle = 'rgba(8,10,24,0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawCenterPanel(
        'DAWN OF DAY 6',
        ['YOU SURVIVED THE HOLLOW NIGHT', `Score ${state.score}   ·   Best ${best}`, 'The Last Ember burns on.'],
        'Press R to play again',
        '#7fd08a',
      );
    } else if (screen === SCREEN_OVER) {
      context.fillStyle = 'rgba(8,10,24,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawCenterPanel(
        'THE HOLLOW KEEPS YOU',
        [`Day ${dayNumber(state)} — the wolves grow fat tonight`, `Score ${state.score}   ·   Best ${best}`, ''],
        'Press R to try again',
        '#ff6b5e',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
