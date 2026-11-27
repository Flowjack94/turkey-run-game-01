// The game's rules and state, with no drawing and no browser in it: the turkey's run, the
// scrolling farmyard, the farmer closing in behind, the obstacles (fences, hay bales, ovens),
// the knives the farmer throws, the corn to eat, and the forest 1200 m away that means escape.
// step() advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns: the pools are allocated once, at boot.
//
// Coordinates: the turkey stays at PLAYER.x on screen; the world scrolls left under it. Every
// world object has a worldX; its screen x is worldX - scrollX. Knives are thrown forward by the
// farmer, so they carry a world speed faster than the scroll.
import {
  CORN,
  DANGER,
  FIELD,
  GOAL_M,
  KNIFE,
  LEVEL,
  LIVES,
  OBSTACLE,
  PLAYER,
  POOL_SIZE,
  PX_PER_M,
  RUN,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_HAY = 1;
export const KIND_OVEN = 2;
export const KIND_KNIFE = 3;
export const KIND_CORN = 4;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    grounded: true,
    ducking: false,
    invulnerable: 0,
    coyote: 0,
    jumpBuffer: 0,
    squash: 0,
    runPhase: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_FENCE, worldX: 0, y: 0, width: 0, height: 0, vx: 0, spin: 0 });
  }
  const particles = [];
  for (let index = 0; index < 96; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff', kind: 0 });
  }
  const popups = [];
  for (let index = 0; index < 16; index += 1) {
    popups.push({ active: false, x: 0, y: 0, life: 0, text: '' });
  }
  const state = {
    player,
    items,
    particles,
    popups,
    score: 0,
    cornScore: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    distanceM: 0,
    scrollX: 0,
    speed: RUN.speedStart,
    danger: 0,
    endReason: null,
    shake: 0,
    nextSpawnAt: 0,
    dustTimer: 0,
    passed: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.ducking = false;
    player.invulnerable = 0;
    player.coyote = 0;
    player.jumpBuffer = 0;
    player.squash = 0;
    player.runPhase = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0;
    state.cornScore = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distanceM = 0;
    state.scrollX = 0;
    state.speed = RUN.speedStart;
    state.danger = 0;
    state.endReason = null;
    state.shake = 0;
    state.nextSpawnAt = 1400;
    state.dustTimer = 0;
    state.passed = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function freePopup() {
    for (let index = 0; index < popups.length; index += 1) if (!popups[index].active) return popups[index];
    return null;
  }

  function burst(x, y, count, color, kind, speed) {
    for (let n = 0; n < count; n += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - speed * 0.4;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 3 + random() * 5;
      p.color = color;
      p.kind = kind;
    }
  }

  function popup(x, y, text) {
    const p = freePopup();
    if (p === null) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.life = 0.9;
    p.text = text;
  }

  function spawnObstacle(kind, worldX) {
    const item = freeItem();
    if (item === null) return;
    const spec = kind === KIND_FENCE ? OBSTACLE.fence : kind === KIND_HAY ? OBSTACLE.hay : OBSTACLE.oven;
    item.active = true;
    item.kind = kind;
    item.worldX = worldX;
    item.width = spec.width;
    item.height = spec.height;
    item.y = FIELD.groundY - spec.height;
    item.vx = 0;
    item.spin = 0;
  }

  function spawnCorn(worldX, y) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.worldX = worldX;
    item.width = CORN.size;
    item.height = CORN.size;
    item.y = y;
    item.vx = 0;
    item.spin = 0;
  }

  function spawnKnife(lead) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    // Thrown from the farmer's hands, at the standing turkey's head height. A volley staggers
    // its knives behind the first one so they arrive one after another.
    item.worldX = state.scrollX + PLAYER.x - farmerGap() + 30 - (lead || 0);
    item.width = KNIFE.width;
    item.height = KNIFE.height;
    item.y = FIELD.groundY - 50;
    item.vx = state.speed + KNIFE.extraSpeed;
    item.spin = 0;
  }

  /** How far behind the turkey the farmer runs, in screen px: danger closes the gap. */
  function farmerGap() {
    return 230 - (state.danger / 100) * 175;
  }

  function gapForLevel() {
    // Patterns stay at least ~0.9 s apart however fast the run gets: the turkey needs time
    // to land from one jump before the next obstacle asks for another.
    return Math.max(340, state.speed * 0.9 + random() * 120);
  }

  /** Whether an active item of `kind` sits on screen ahead of the turkey, within `reach` px. */
  function threatNear(kind, reach) {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active || item.kind !== kind) continue;
      const sx = item.worldX - state.scrollX;
      if (sx > PLAYER.x - 40 && sx < PLAYER.x + reach) return true;
    }
    return false;
  }

  /** Pick the next thing the farm throws at the turkey and lay it out ahead. */
  function spawnPattern() {
    const at = state.nextSpawnAt;
    const roll = random();
    const level = state.level;
    if (roll < 0.16) {
      // A line of corn on the ground, free points for staying low.
      for (let i = 0; i < 4; i += 1) spawnCorn(at + i * 44, FIELD.groundY - CORN.size - 6);
    } else if (roll < 0.30) {
      // One obstacle with a corn arc over it: jumping pays. Not while a knife is flying —
      // the turkey cannot jump and duck at once.
      if (threatNear(KIND_KNIFE, 600)) {
        for (let i = 0; i < 4; i += 1) spawnCorn(at + i * 44, FIELD.groundY - CORN.size - 6);
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      const kind = level >= 3 && random() < 0.4 ? KIND_OVEN : random() < 0.5 ? KIND_FENCE : KIND_HAY;
      spawnObstacle(kind, at);
      const spec = kind === KIND_FENCE ? OBSTACLE.fence : kind === KIND_HAY ? OBSTACLE.hay : OBSTACLE.oven;
      spawnCorn(at - 30, FIELD.groundY - 150);
      spawnCorn(at + spec.width / 2 - 13, FIELD.groundY - 185);
      spawnCorn(at + spec.width + 10, FIELD.groundY - 150);
    } else if (roll < 0.44) {
      // The farmer hurls knives: duck under them. Never while an obstacle is already close
      // ahead — ducking into a fence is not a fair test.
      if (threatNear(KIND_FENCE, 700) || threatNear(KIND_HAY, 700) || threatNear(KIND_OVEN, 700)) {
        for (let i = 0; i < 4; i += 1) spawnCorn(at + i * 44, FIELD.groundY - CORN.size - 6);
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      const count = 1 + Math.floor(random() * Math.min(3, 1 + Math.floor(level / KNIFE.perLevel)));
      for (let i = 0; i < count; i += 1) spawnKnife(i * 110);
      state.nextSpawnAt = at + 560;
      return;
    } else if (roll < 0.58 && level >= 3) {
      // A double hurdle: fence, then hay, close behind — far enough apart at speed that the
      // turkey lands from the first jump before the second asks for another.
      if (threatNear(KIND_KNIFE, 600)) {
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      const secondAt = at + Math.max(190, state.speed * 0.55);
      spawnObstacle(KIND_FENCE, at);
      spawnObstacle(KIND_HAY, secondAt);
      state.nextSpawnAt = secondAt + gapForLevel();
      return;
    } else if (roll < 0.72 && level >= 2) {
      if (threatNear(KIND_KNIFE, 600)) {
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      spawnObstacle(KIND_OVEN, at);
    } else if (roll < 0.86) {
      if (threatNear(KIND_KNIFE, 600)) {
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      spawnObstacle(random() < 0.5 ? KIND_FENCE : KIND_HAY, at);
    } else {
      if (threatNear(KIND_KNIFE, 600)) {
        state.nextSpawnAt = at + gapForLevel();
        return;
      }
      spawnObstacle(KIND_FENCE, at);
      spawnCorn(at + 120, FIELD.groundY - CORN.size - 6);
    }
    state.nextSpawnAt = at + gapForLevel();
  }

  function playerBox() {
    const h = player.ducking ? PLAYER.duckHeight : PLAYER.height;
    return { x: PLAYER.x, y: player.y + (PLAYER.height - h), width: PLAYER.width, height: h };
  }

  /**
   * One fixed step. `jump` is a fresh press this step, `duck` is held. With `harmless` set (the
   * title screen's backdrop) the world scrolls but nothing touches the player and nothing scores.
   */
  function step(dt, jump, duck, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    state.speed = Math.min(RUN.speedMax, RUN.speedStart + state.elapsed * RUN.speedPerSecond);
    state.scrollX += state.speed * dt;
    state.distanceM = state.scrollX / PX_PER_M;
    if (!harmless) state.score = Math.floor(state.distanceM) + state.passed * 2 + state.cornScore;

    // The farmer's threat: clean running bleeds danger off, slowly.
    if (!harmless && state.danger > 0) state.danger = Math.max(0, state.danger - DANGER.decayPerSecond * dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // --- the turkey ---
    if (jump) player.jumpBuffer = PLAYER.jumpBuffer;
    else if (player.jumpBuffer > 0) player.jumpBuffer -= dt;
    if (player.grounded) player.coyote = PLAYER.coyote;
    else if (player.coyote > 0) player.coyote -= dt;
    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = -PLAYER.jumpV;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      player.squash = -0.22;
    }
    player.ducking = duck && player.grounded;
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY - PLAYER.height) {
      if (!player.grounded && player.vy > 500) {
        player.squash = 0.25;
        burst(PLAYER.x + PLAYER.width / 2, FIELD.groundY - 4, 6, '#d9b48a', 0, 120);
      }
      player.y = FIELD.groundY - PLAYER.height;
      player.vy = 0;
      player.grounded = true;
    } else if (player.y < FIELD.groundY - PLAYER.height) {
      player.grounded = false;
    }
    if (player.squash !== 0) player.squash += (0 - player.squash) * Math.min(1, dt * 10);
    player.runPhase += dt * state.speed * 0.045;

    // Running dust.
    if (player.grounded && !harmless) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        state.dustTimer = 0.09;
        const p = freeParticle();
        if (p !== null) {
          p.active = true;
          p.x = PLAYER.x + 8;
          p.y = FIELD.groundY - 2;
          p.vx = -state.speed * 0.25 - random() * 40;
          p.vy = -30 - random() * 50;
          p.maxLife = 0.5;
          p.life = 0.5;
          p.size = 3 + random() * 4;
          p.color = '#d9b48a';
          p.kind = 0;
        }
      }
    }

    // --- spawner ---
    if (state.scrollX + FIELD.width + 200 > state.nextSpawnAt) spawnPattern();

    // --- items ---
    const box = playerBox();
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        item.worldX += item.vx * dt;
        item.spin += dt * 14;
      }
      const sx = item.worldX - state.scrollX;
      if (sx + item.width < -80 || sx > FIELD.width + 200) {
        if (item.kind !== KIND_CORN && item.kind !== KIND_KNIFE && sx + item.width < -80 && !harmless) {
          state.passed += 1;
        }
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const itemBox = { x: sx, y: item.y, width: item.width, height: item.height };
      if (!overlaps(itemBox, box)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.cornScore += CORN.points;
        events |= EVENT_CORN;
        burst(sx + item.width / 2, item.y + item.height / 2, 8, '#f2c94c', 1, 160);
        popup(sx, item.y - 10, `+${CORN.points}`);
      } else if (player.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.danger = Math.min(100, state.danger + DANGER.perHit);
        player.invulnerable = PLAYER.invulnerable;
        state.shake = 1;
        events |= EVENT_HIT;
        burst(PLAYER.x + PLAYER.width / 2, player.y + 20, 16, '#e8a33c', 2, 320);
        if (state.lives <= 0 || state.danger >= 100) {
          state.endReason = 'caught';
          events |= EVENT_OVER;
          break;
        }
      }
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // --- particles & popups ---
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 2) p.vy += 900 * dt;
      else p.vy += 140 * dt;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const p = popups[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
      else p.y -= 42 * dt;
    }

    // --- the goal: the forest ---
    if (!harmless && state.distanceM >= GOAL_M) {
      state.endReason = 'escaped';
      events |= EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, farmerGap, playerBox };
}
