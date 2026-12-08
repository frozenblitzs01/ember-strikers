// The brains of the other nine players: teammates support the carrier,
// opponents press the ball and mark, and each goalkeeper guards its line.
// Every decision is a target point + a speed; match.js moves the bodies.

import { GOAL, PITCH, RUN_SPEED } from './config.js';
import { dist } from './physics.js';

/** Formation spots for a team, as fractions of the pitch (attack direction +1). */
function formationSpots(team, index) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const dir = team.attack;
  const spots = [
    // 0: goalkeeper, 1-2: defenders, 3: midfielder, 4: striker
    { x: cx - dir * PITCH.w * 0.44, y: cy },
    { x: cx - dir * PITCH.w * 0.26, y: PITCH.y + PITCH.h * 0.28 },
    { x: cx - dir * PITCH.w * 0.26, y: PITCH.y + PITCH.h * 0.72 },
    { x: cx - dir * PITCH.w * 0.08, y: cy },
    { x: cx + dir * PITCH.w * 0.16, y: cy },
  ];
  return spots[index] ?? { x: cx, y: cy };
}

/** Where a player should head this frame, and how hard to run there. */
export function decideMove(player, match) {
  const { ball, players } = match;
  const team = player.team;
  const goalX = team.attack > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const ownGoalX = team.attack > 0 ? PITCH.x : PITCH.x + PITCH.w;

  // The goalkeeper lives on its line, shuffling with the ball, and rushes out
  // only when a shot is already flying at it.
  if (player.role === 'gk') {
    const ballComing = Math.abs(ball.vx) > 320 && Math.sign(ball.vx) === Math.sign(ownGoalX - ball.x);
    if (ballComing && dist(ball.x, ball.y, ownGoalX, goalY) < 260) {
      return { tx: ball.x, ty: ball.y, speed: RUN_SPEED * 1.15 };
    }
    const guardX = ownGoalX + (team.attack > 0 ? 26 : -26);
    const guardY = goalY + (ball.y - goalY) * 0.42;
    return { tx: guardX, ty: guardY, speed: RUN_SPEED * 0.8 };
  }

  const carrier = match.carrier;
  const myTeamHasBall = carrier && carrier.team === team;
  const ballLoose = !carrier;

  // Chase a loose ball: the two nearest outfielders go, the rest hold shape.
  if (ballLoose) {
    const mates = players.filter((p) => p.team === team && p.role !== 'gk');
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (sorted[0] === player || sorted[1] === player) {
      return { tx: ball.x, ty: ball.y, speed: RUN_SPEED * 1.02 };
    }
  }

  // With the ball, the carrier dribbles at goal; mates push into space ahead.
  if (myTeamHasBall) {
    if (carrier === player) {
      // Veer away from the nearest opponent, then drive at the goal.
      const foe = nearestFoe(player, match);
      let tx = goalX;
      let ty = goalY;
      if (foe && dist(player.x, player.y, foe.x, foe.y) < 70) {
        ty += player.y < foe.y ? -90 : 90;
      }
      return { tx, ty, speed: RUN_SPEED * 0.95 };
    }
    const spot = formationSpots(team, player.index);
    const push = PITCH.w * 0.12 * team.attack;
    const openY = spot.y + (ball.y - spot.y) * 0.25;
    return { tx: spot.x + push, ty: openY, speed: RUN_SPEED * 0.7 };
  }

  // Defending: the nearest two press the carrier, the rest fall goal-side.
  const mates = players.filter((p) => p.team === team && p.role !== 'gk');
  const sorted = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (sorted[0] === player || sorted[1] === player) {
    return { tx: ball.x, ty: ball.y, speed: RUN_SPEED * 1.02 };
  }
  const spot = formationSpots(team, player.index);
  const midX = (spot.x + ball.x) / 2;
  const midY = (spot.y + ball.y) / 2;
  const goalSideX = spot.x + (ownGoalX - spot.x) * 0.25;
  return { tx: (goalSideX + midX) / 2, ty: (spot.y + midY) / 2, speed: RUN_SPEED * 0.75 };
}

function nearestFoe(player, match) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team === player.team) continue;
    const d = dist(player.x, player.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pick the pass target: the teammate best aligned with the aim direction. */
export function pickPassTarget(carrier, aimX, aimY, players) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * aimX + dy * aimY) / d;
    const score = align * 2 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
