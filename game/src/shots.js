// The screenshot scenes behind ?shot=start|play|end|escape. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (jump
// the fences, hay and ovens; duck the knives the farmer throws), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
//
//   start   a few seconds of the title backdrop, knives and corn drifting by
//   play    a busy mid-run frame, ~24 s in, pilot dodging well
//   end     a hurried pilot that reacts too late and gets caught
//   escape  a careful pilot that runs the whole 1200 m to the forest
import { FIELD, GOAL_M, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_CORN, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
/** The play scene is picked from this window: the busiest frame the pilot runs through. */
const PLAY_WINDOW_START = 18;
const PLAY_WINDOW_END = 30;
const END_LIMIT_SECONDS = 600;
const ESCAPE_LIMIT_SECONDS = 600;
/** A careful pilot for play and escape; a hurried one for end. */
const SKILL_GOOD = 1;
const SKILL_BAD = 0.4;
const SAMPLE = 1 / 30;

/** How busy a frame looks: obstacles, knives and corn on screen, the turkey mid-jump. */
function busyness(state) {
  let score = 0;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active) continue;
    const sx = item.worldX - state.scrollX;
    if (sx < -60 || sx > FIELD.width + 60) continue;
    score += item.kind === KIND_KNIFE ? 3 : item.kind === KIND_CORN ? 1 : 2;
  }
  if (!state.player.grounded) score += 1;
  return score;
}

/** Screen x of a world object's front edge, right now. */
function screenXOf(state, item) {
  return item.worldX - state.scrollX;
}

/**
 * The autopilot's one decision per step: whether to jump and whether to duck.
 * - A knife closing in at head height means duck (a jump would land in it). The duck window
 *   is tight — only while the knife is actually about to cross the turkey — so the pilot can
 *   still jump an obstacle a moment later.
 * - A fence, hay bale or oven close ahead means jump, timed to clear it. The turkey's feet
 *   clear the obstacle's top only during a window after take-off (the jump is a parabola:
 *   feet above height h for t in (tLo, tHi), from jumpV*t - g*t^2/2 > h), so the jump starts
 *   when the gap to the obstacle sits inside [tLo*speed, tHi*speed - width - turkeyWidth].
 * `skill` 1 is a careful pilot; 0.55 is a hurried one that jumps too late and gets caught.
 * Exported for automated checks; the game itself uses stageShot.
 */
export function autopilot(state, skill) {
  const player = state.player;
  const px = PLAYER.x;
  const pr = px + PLAYER.width;
  const ground = 620;
  let duck = false;
  let jump = false;

  // Knives: one at head height, closing in, is ducked under, never jumped over — unless a
  // fence, hay bale or oven needs a jump right now. The jump takes priority: the knife is
  // still a moment away, and the turkey lands in time to duck under it.
  const duckReach = 40 + 380 * skill;
  let knifeClosing = false;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind !== KIND_KNIFE) continue;
    const sx = screenXOf(state, item);
    const closing = sx + item.width > px - 30 && sx < pr + duckReach;
    const atHead = item.y < ground - 20;
    if (closing && atHead) {
      knifeClosing = true;
      break;
    }
  }

  // Obstacles: jump when the nearest one's front is inside the jump window.
  if (player.grounded) {
    let nearest = null;
    let nearestX = Infinity;
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind === KIND_KNIFE || item.kind === KIND_CORN) continue;
      const sx = screenXOf(state, item);
      if (sx + item.width <= pr) continue;
      if (sx < nearestX) {
        nearestX = sx;
        nearest = item;
      }
    }
    if (nearest !== null) {
      const h = nearest.height;
      const disc = PLAYER.jumpV * PLAYER.jumpV - 2 * PLAYER.gravity * h;
      if (disc > 0) {
        const root = Math.sqrt(disc);
        const tLo = (PLAYER.jumpV - root) / PLAYER.gravity;
        const tHi = (PLAYER.jumpV + root) / PLAYER.gravity;
        const lo = tLo * state.speed;
        const hi = (tHi * state.speed - nearest.width - PLAYER.width) * skill;
        const gap = nearestX - pr;
        if (gap <= hi - 12 && gap >= lo - 40) jump = true;
      }
    }
  }
  duck = knifeClosing && !jump;
  return { jump, duck };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score to
 * show. `escape` runs until the turkey reaches the forest (or is caught, which a good pilot
 * should avoid); `end` runs until the bad pilot is caught.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'escape') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const skill = name === 'end' ? SKILL_BAD : SKILL_GOOD;
  const limit = name === 'play' ? PLAY_WINDOW_END : name === 'escape' ? ESCAPE_LIMIT_SECONDS : END_LIMIT_SECONDS;
  if (name === 'play') {
    // Two passes: first find the busiest moment in the window, then re-run to exactly that
    // moment (the seed makes the run deterministic, so the second pass lands on it).
    let bestAt = PLAY_SECONDS;
    let bestScore = -1;
    for (let index = 0; index < limit / STEP; index += 1) {
      const { jump, duck } = autopilot(world.state, skill);
      const events = world.step(STEP, jump, duck, false);
      if (events & EVENT_OVER) break;
      if (world.state.elapsed >= PLAY_WINDOW_START) {
        const b = busyness(world.state);
        if (b > bestScore) {
          bestScore = b;
          bestAt = world.state.elapsed;
        }
      }
    }
    world.reset();
    for (let index = 0; index < bestAt / STEP; index += 1) {
      const { jump, duck } = autopilot(world.state, skill);
      const events = world.step(STEP, jump, duck, false);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < limit / STEP; index += 1) {
    const { jump, duck } = autopilot(world.state, skill);
    const events = world.step(STEP, jump, duck, false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0 || world.state.endReason !== null;
  const screen = name === 'play' && !over ? SCREEN_PLAY : SCREEN_OVER;
  if (over) {
    // Let the hit shake die down and the feathers settle before the frame is painted.
    for (let index = 0; index < 24; index += 1) world.step(STEP, false, false, true);
  }
  return { screen, best: world.state.score };
}
