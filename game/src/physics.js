// Movement and ball helpers: distances, clamping to the pitch, and the
// ball's flight (including a shot that rises, with a shadow on the grass).

import { BALL_R, GOAL, PITCH, PLAYER_R } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clampToPitch(p, r) {
  p.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.w - r, p.x));
  p.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.h - r, p.y));
}

/** True when the ball's centre is inside a goal mouth (either end). */
export function ballInGoal(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  if (Math.abs(ball.y - cy) > GOAL.half) return 0;
  if (ball.x < PITCH.x - 2) return -1; // left goal: away's goal, home scores
  if (ball.x > PITCH.x + PITCH.w + 2) return 1; // right goal: home's goal, away scores
  return 0;
}

/** Bounce the ball off the pitch walls, except through an open goal mouth. */
export function bounceBall(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.half;
  let bounced = false;
  if (ball.x < PITCH.x + BALL_R && !(inMouth && ball.vx < 0)) {
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.55;
    bounced = true;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R && !(inMouth && ball.vx > 0)) {
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.55;
    bounced = true;
  }
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
    bounced = true;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
    bounced = true;
  }
  return bounced;
}

/** Keep two players from overlapping: push both apart along their centres. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_R * 2;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}
