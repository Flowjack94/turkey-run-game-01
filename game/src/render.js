// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Warm
// Thanksgiving sunset palette, a parallax farm (sun, clouds, barn, fence, grass), a squash-and-
// stretch turkey, the farmer closing in behind, ovens with a glowing door, spinning thrown knives,
// corn, dust and feather particles, floating score popups, and a HUD with score, distance to the
// forest and hearts. Text that holds a number is rebuilt only when the number changes, so a frame
// allocates nothing.
import { FIELD, FONT, GOAL_M, LIVES, PALETTE, PLAYER, PX_PER_M } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const HEART = 22;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const levelLabel = cachedLabel('LEVEL ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const distLabel = cachedLabel('');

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

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** The sun, clouds and hills: the slowest parallax layer, tied to the world scroll. */
  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun, fixed in the sky so the run feels like late afternoon.
    circle(1050, 150, 62, PALETTE.sun);
    circle(1050, 150, 46, '#fff8d6');
    // Clouds drift at a tenth of the scroll.
    const off = (state.scrollX * 0.1) % 1400;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + 120 - off) % 1400 + 1400) % 1400 - 60;
      const cy = 70 + (i % 3) * 46;
      ellipse(cx, cy, 62, 18, PALETTE.cloud);
      ellipse(cx + 40, cy + 6, 44, 14, PALETTE.cloud);
      ellipse(cx - 44, cy + 8, 36, 12, PALETTE.cloud);
    }
    // Rolling hills, far layer.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    const hillOff = (state.scrollX * 0.2) % 1280;
    for (let x = -hillOff; x <= FIELD.width + 320; x += 320) {
      context.quadraticCurveTo(x + 160, FIELD.groundY - 130, x + 320, FIELD.groundY);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  /** Barn, silo and trees: the mid-far layer, tied to a fifth of the scroll. */
  function drawFarm(state) {
    const off = (state.scrollX * 0.2) % 1600;
    // Barn, every 1600 px of world.
    const bx = 900 - off;
    if (bx > -260 && bx < FIELD.width + 60) {
      context.fillStyle = PALETTE.barn;
      context.fillRect(bx, FIELD.groundY - 150, 190, 150);
      context.fillStyle = PALETTE.barnRoof;
      context.beginPath();
      context.moveTo(bx - 12, FIELD.groundY - 150);
      context.lineTo(bx + 95, FIELD.groundY - 205);
      context.lineTo(bx + 202, FIELD.groundY - 150);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.barnTrim;
      context.fillRect(bx + 78, FIELD.groundY - 78, 34, 78);
      context.fillRect(bx + 22, FIELD.groundY - 128, 30, 30);
      context.fillRect(bx + 138, FIELD.groundY - 128, 30, 30);
    }
    // Silo next to the barn.
    const sx = bx + 215;
    if (sx > -60 && sx < FIELD.width + 60) {
      context.fillStyle = PALETTE.silo;
      context.fillRect(sx, FIELD.groundY - 175, 52, 175);
      context.fillStyle = '#7c828c';
      context.beginPath();
      context.arc(sx + 26, FIELD.groundY - 175, 26, Math.PI, 0);
      context.fill();
    }
    // Tree silhouettes.
    for (let i = 0; i < 3; i += 1) {
      const tx = ((i * 560 + 260 - off) % 1600 + 1600) % 1600 - 80;
      context.fillStyle = PALETTE.treeDark;
      context.fillRect(tx + 14, FIELD.groundY - 62, 10, 62);
      circle(tx + 19, FIELD.groundY - 88, 34, PALETTE.tree);
      circle(tx - 6, FIELD.groundY - 66, 22, PALETTE.tree);
      circle(tx + 44, FIELD.groundY - 66, 22, PALETTE.tree);
    }
    // Near hills, a third of the scroll.
    const nearOff = (state.scrollX * 0.35) % 1280;
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = -nearOff; x <= FIELD.width + 256; x += 256) {
      context.quadraticCurveTo(x + 128, FIELD.groundY - 70, x + 256, FIELD.groundY);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  /** Fence posts and grass: the fast layer, tied to half the scroll. */
  function drawFenceLine(state) {
    const off = (state.scrollX * 0.5) % 120;
    context.fillStyle = PALETTE.fence;
    for (let x = -off; x < FIELD.width + 120; x += 120) {
      context.fillRect(x, FIELD.groundY - 58, 10, 58);
    }
    context.fillRect(0, FIELD.groundY - 52, FIELD.width, 7);
    context.fillRect(0, FIELD.groundY - 32, FIELD.width, 7);
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY + 10, FIELD.width, FIELD.height - FIELD.groundY - 10);
    context.fillStyle = PALETTE.groundDark;
    const off = state.scrollX % 90;
    for (let x = -off; x < FIELD.width; x += 90) {
      context.fillRect(x, FIELD.groundY + 34, 46, 5);
      context.fillRect(x + 30, FIELD.groundY + 66, 30, 4);
    }
    // Grass tufts, scrolling with the world.
    context.fillStyle = PALETTE.groundTop;
    const tuftOff = state.scrollX % 140;
    for (let x = -tuftOff; x < FIELD.width; x += 140) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 2);
      context.lineTo(x + 5, FIELD.groundY - 12);
      context.lineTo(x + 10, FIELD.groundY + 2);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(x + 60, FIELD.groundY + 2);
      context.lineTo(x + 66, FIELD.groundY - 10);
      context.lineTo(x + 72, FIELD.groundY + 2);
      context.closePath();
      context.fill();
    }
  }

  /** The turkey: a fan of five tail feathers, a round body, a small head and a red wattle.
   *  squash stretches it on jump and squashes it on landing; legs pump while it runs. */
  function drawTurkey(player, state) {
    const cx = PLAYER.x + PLAYER.width / 2;
    const base = player.y + PLAYER.height;
    const squash = player.squash || 0;
    const sy = 1 + squash;
    const sx = 1 - squash * 0.6;
    const bob = player.grounded ? Math.abs(Math.sin(player.runPhase)) * 3 : 0;
    context.save();
    context.translate(cx, base - bob);
    context.scale(sx, sy);
    context.translate(-cx, -(base - bob));
    // Tail fan: five feathers fanning out behind.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.32;
      const len = 52 - Math.abs(i - 2) * 7;
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(cx - 26 + Math.cos(angle) * len * 0.4, base - 22 + Math.sin(angle) * len * 0.55, 13, len * 0.5, angle + Math.PI / 2, 0, Math.PI * 2);
      context.fill();
    }
    // Body.
    ellipse(cx, base - 20, 30, 24, PALETTE.player);
    ellipse(cx - 6, base - 26, 18, 14, PALETTE.playerDark);
    // Head + beak + wattle, facing right.
    circle(cx + 22, base - 48, 13, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 32, base - 50);
    context.lineTo(cx + 46, base - 44);
    context.lineTo(cx + 32, base - 40);
    context.closePath();
    context.fill();
    context.fillStyle = '#222';
    circle(cx + 26, base - 52, 2.5, '#222');
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(cx + 26, base - 36, 5, 9, 0.3, 0, Math.PI * 2);
    context.fill();
    // Legs: pumping while running, tucked while airborne.
    context.strokeStyle = PALETTE.leg;
    context.lineWidth = 4;
    context.lineCap = 'round';
    if (player.grounded) {
      const swing = Math.sin(player.runPhase) * 10;
      context.beginPath();
      context.moveTo(cx - 8, base - 4);
      context.lineTo(cx - 8 + swing, base + 2);
      context.moveTo(cx + 8, base - 4);
      context.lineTo(cx + 8 - swing, base + 2);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(cx - 8, base - 4);
      context.lineTo(cx - 12, base + 4);
      context.moveTo(cx + 8, base - 4);
      context.lineTo(cx + 12, base + 4);
      context.stroke();
    }
    context.restore();
  }

  /** The farmer, chasing from behind: straw hat, red plaid shirt, denim overalls, a carving
   *  knife in one hand. His screen x is set by the world's danger: the closer he gets, the
   *  more of him the player sees. */
  function drawFarmer(state) {
    const gap = state.danger === undefined ? 230 : 230 - (state.danger / 100) * 175;
    const fx = PLAYER.x - gap;
    if (fx + 70 < 0) return;
    const base = FIELD.groundY;
    const phase = state.player.runPhase * 1.15;
    const bob = Math.abs(Math.sin(phase)) * 3;
    const lean = 0.12;
    context.save();
    context.translate(fx + 30, base - bob);
    context.rotate(lean);
    context.translate(-(fx + 30), -(base - bob));
    // Legs, pumping.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9;
    context.lineCap = 'round';
    const swing = Math.sin(phase) * 12;
    context.beginPath();
    context.moveTo(fx + 22, base - 46);
    context.lineTo(fx + 22 + swing, base);
    context.moveTo(fx + 38, base - 46);
    context.lineTo(fx + 38 - swing, base);
    context.stroke();
    // Overalls + shirt.
    context.fillStyle = PALETTE.farmerPants;
    context.fillRect(fx + 12, base - 78, 36, 36);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(fx + 8, base - 108, 44, 34);
    context.fillStyle = PALETTE.farmerPlaid;
    context.fillRect(fx + 8, base - 100, 44, 5);
    context.fillRect(fx + 8, base - 86, 44, 5);
    // Arm reaching forward, carving knife in hand.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(fx + 46, base - 100);
    context.lineTo(fx + 66, base - 88);
    context.stroke();
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(fx + 66, base - 92);
    context.lineTo(fx + 88, base - 84);
    context.lineTo(fx + 68, base - 78);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(fx + 60, base - 92, 9, 7);
    // Head, beard, angry eyes, straw hat.
    circle(fx + 30, base - 122, 15, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.ellipse(fx + 30, base - 110, 13, 9, 0, 0, Math.PI);
    context.fill();
    context.fillStyle = '#222';
    circle(fx + 35, base - 126, 2.5, '#222');
    circle(fx + 25, base - 126, 2.5, '#222');
    context.strokeStyle = '#222';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(fx + 22, base - 132);
    context.lineTo(fx + 28, base - 130);
    context.moveTo(fx + 38, base - 132);
    context.lineTo(fx + 32, base - 130);
    context.stroke();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(fx + 30, base - 134, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(fx + 18, base - 150, 24, 16);
    context.fillStyle = PALETTE.farmerHatBand;
    context.fillRect(fx + 18, base - 138, 24, 5);
    context.restore();
  }

  function drawFence(item, sx) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(sx, item.y, 8, item.height);
    context.fillRect(sx + item.width - 8, item.y, 8, item.height);
    context.fillRect(sx - 6, item.y + 8, item.width + 12, 8);
    context.fillRect(sx - 6, item.y + 26, item.width + 12, 8);
  }

  function drawHay(item, sx) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(sx + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(sx + item.width / 2, item.y + item.height / 2, item.width / 2 - 12, item.height / 2 - 12, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(sx + item.width / 2, item.y + item.height / 2, item.width / 4, item.height / 4, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawOven(item, sx) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(sx, item.y, item.width, item.height);
    context.fillStyle = '#2a2a2e';
    context.fillRect(sx + 8, item.y + 10, item.width - 16, item.height - 20);
    // Glowing door: the dinner that awaits.
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(sx + 16, item.y + 26, item.width - 32, 46);
    context.fillStyle = PALETTE.ovenGlow;
    context.fillRect(sx + 22, item.y + 32, item.width - 44, 12);
    context.fillStyle = '#2a2a2e';
    context.fillRect(sx + item.width / 2 - 4, item.y + 44, 8, 4);
    // Chimney with a smoke curl.
    context.fillStyle = '#2a2a2e';
    context.fillRect(sx + item.width - 26, item.y - 26, 16, 26);
    context.fillStyle = 'rgba(232, 228, 218, 0.7)';
    circle(sx + item.width - 18, item.y - 36, 7, 'rgba(232, 228, 218, 0.7)');
    circle(sx + item.width - 24, item.y - 50, 9, 'rgba(232, 228, 218, 0.45)');
    // Little legs.
    context.fillStyle = '#2a2a2e';
    context.fillRect(sx + 6, item.y + item.height - 2, 10, 8);
    context.fillRect(sx + item.width - 16, item.y + item.height - 2, 10, 8);
  }

  function drawKnife(item, sx) {
    context.save();
    context.translate(sx + item.width / 2, item.y + item.height / 2);
    context.rotate(item.spin || 0);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-item.width / 2 + 14, -6);
    context.lineTo(item.width / 2, 0);
    context.lineTo(-item.width / 2 + 14, 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.fillRect(-item.width / 2 + 14, -1, item.width - 14, 2);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-item.width / 2, -5, 16, 10);
    context.restore();
  }

  function drawCorn(item, sx) {
    const cx = sx + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 10);
    context.lineTo(cx - 20, cy - 4);
    context.lineTo(cx - 8, cy + 2);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + 12, cy + 10);
    context.lineTo(cx + 20, cy - 4);
    context.lineTo(cx + 8, cy + 2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 9, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a521';
    for (let r = -1; r <= 1; r += 1) {
      context.fillRect(cx - 6, cy + r * 7, 12, 2);
    }
  }

  function drawItems(state) {
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      const sx = item.worldX - state.scrollX;
      if (sx + item.width < -100 || sx > FIELD.width + 100) continue;
      if (item.kind === KIND_CORN) drawCorn(item, sx);
      else if (item.kind === KIND_KNIFE) drawKnife(item, sx);
      else if (item.kind === KIND_FENCE) drawFence(item, sx);
      else if (item.kind === KIND_HAY) drawHay(item, sx);
      else if (item.kind === KIND_OVEN) drawOven(item, sx);
    }
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = alpha;
      if (p.kind === 2) {
        // Feathers: little orange ellipses.
        context.fillStyle = p.color;
        context.beginPath();
        context.ellipse(p.x, p.y, p.size, p.size * 0.55, p.vx * 0.01, 0, Math.PI * 2);
        context.fill();
      } else {
        circle(p.x, p.y, p.size * alpha + 1, p.color);
      }
    }
    context.globalAlpha = 1;
    for (let index = 0; index < state.popups.length; index += 1) {
      const p = state.popups[index];
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, p.life / 0.4);
      text(p.text, p.x, p.y, 24, PALETTE.popup, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score, top left, on a little plaque.
    context.fillStyle = 'rgba(43, 26, 18, 0.55)';
    context.fillRect(14, 12, 340, 46);
    text(scoreLabel(state.score), 26, 22, 28, PALETTE.text, 'left');
    text(levelLabel(state.level), 240, 22, 20, PALETTE.muted, 'left');
    // Distance bar, top centre: the road to the forest.
    const barW = 420;
    const barX = (FIELD.width - barW) / 2;
    const frac = Math.min(1, state.distanceM / GOAL_M);
    context.fillStyle = 'rgba(43, 26, 18, 0.55)';
    context.fillRect(barX - 10, 12, barW + 20, 46);
    context.fillStyle = PALETTE.barBack;
    context.fillRect(barX, 24, barW, 16);
    context.fillStyle = PALETTE.barFill;
    context.fillRect(barX, 24, barW * frac, 16);
    // Forest marker at the end of the bar.
    context.fillStyle = PALETTE.barForest;
    context.beginPath();
    context.moveTo(barX + barW + 2, 22);
    context.lineTo(barX + barW + 10, 38);
    context.lineTo(barX + barW - 6, 38);
    context.closePath();
    context.fill();
    text(distLabel(`${Math.max(0, Math.ceil(GOAL_M - state.distanceM))}m to the forest`), barX + barW / 2, 42, 15, PALETTE.muted, 'center');
    // Hearts, top right.
    const firstHeart = FIELD.width - 24 - LIVES * (HEART + HEART_GAP) + HEART_GAP;
    for (let life = 0; life < LIVES; life += 1) {
      const hx = firstHeart + life * (HEART + HEART_GAP);
      const hy = 34;
      context.fillStyle = life < state.lives ? PALETTE.heart : PALETTE.heartEmpty;
      context.beginPath();
      context.moveTo(hx + HEART / 2, hy + HEART * 0.7);
      context.bezierCurveTo(hx, hy + HEART * 0.25, hx + HEART * 0.2, hy - HEART * 0.1, hx + HEART / 2, hy + HEART * 0.2);
      context.bezierCurveTo(hx + HEART * 0.8, hy - HEART * 0.1, hx + HEART, hy + HEART * 0.25, hx + HEART / 2, hy + HEART * 0.7);
      context.fill();
    }
    // Farmer warning when he is close.
    if (state.danger >= 70) {
      const blink = Math.floor(state.elapsed * 4) % 2 === 0;
      if (blink) text('THE FARMER IS RIGHT BEHIND YOU!', FIELD.width / 2, 70, 22, '#ff5d3a', 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming and the farmer wants dinner.',
    'Run 1200 m to the forest. Jump the fences, hay and ovens.',
    'Duck the knives he throws. Eat corn. Do not get caught.',
    '',
  ];
  const PAUSED_LINES = ['The farmer will wait for you. The oven stays hot.'];
  const CAUGHT_LINES = ['', '', ''];
  const ESCAPED_LINES = ['', '', ''];

  /** Paint one frame: the farm, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake on a hit: offset the whole playfield briefly. Deterministic in the
    // elapsed time, so a staged screenshot renders the same frame every time.
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0) {
      const t = state.elapsed * 61;
      shakeX = Math.sin(t * 1.7) * 7 * state.shake;
      shakeY = Math.cos(t * 2.3) * 5 * state.shake;
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state);
    drawFarm(state);
    drawFenceLine(state);
    drawGround(state);
    drawItems(state);
    drawFarmer(state);
    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawTurkey(player, state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('TURKEY RUN', TITLE_LINES, 'Press Space or click to run');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.endReason === 'escaped') {
        ESCAPED_LINES[0] = finalLabel(state.score);
        ESCAPED_LINES[1] = `You ran ${Math.min(GOAL_M, Math.floor(state.distanceM))} m to the forest.`;
        ESCAPED_LINES[2] = bestLabel(best);
        drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Space or click to run again');
      } else {
        CAUGHT_LINES[0] = finalLabel(state.score);
        CAUGHT_LINES[1] = `Caught ${Math.floor(state.distanceM)} m from the coop.`;
        CAUGHT_LINES[2] = bestLabel(best);
        drawPanel('CAUGHT FOR DINNER', CAUGHT_LINES, 'Press Space or click to run again');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
