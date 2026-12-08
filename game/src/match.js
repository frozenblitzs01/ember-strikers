// The match itself: players, ball, score, clock, stamina, goals and tackles.
// One fixed-step update; render.js only paints what this module holds.

import {
  AWAY, BALL_FRICTION, BALL_R, DRIBBLE_PUSH, GOAL, GOAL_PAUSE_SECONDS, HOME,
  MATCH_SECONDS, PASS_SPEED, PITCH, PLAYER_R, RUN_SPEED, SHOT_SPEED, SPRINT_MULT,
  STAMINA_DRAIN, STAMINA_REGEN, STEP, TEAM_SIZE,
} from './config.js';
import { ballInGoal, bounceBall, clampToPitch, dist, separatePlayers } from './physics.js';
import { decideMove, pickPassTarget } from './ai.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const NUMBERS = [1, 4, 5, 8, 10];

function makeTeam(team, rng) {
  const players = [];
  for (let i = 0; i < TEAM_SIZE; i++) {
    players.push({
      team,
      index: i,
      role: i === 0 ? 'gk' : 'out',
      number: NUMBERS[i],
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: team.attack,
      stamina: 100,
      stealAt: 0,
    });
  }
  return players;
}

function kickoffSpots(team) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const dir = team.attack;
  return [
    { x: cx - dir * PITCH.w * 0.44, y: cy },
    { x: cx - dir * PITCH.w * 0.26, y: PITCH.y + PITCH.h * 0.28 },
    { x: cx - dir * PITCH.w * 0.26, y: PITCH.y + PITCH.h * 0.72 },
    { x: cx - dir * PITCH.w * 0.10, y: cy },
    { x: cx - dir * 26, y: cy },
  ];
}

export function createMatch(seed) {
  const rng = createRandom(seed);
  const match = {
    rng,
    screen: SCREEN_TITLE,
    players: [...makeTeam(HOME, rng), ...makeTeam(AWAY, rng)],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0 },
    carrier: null,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    goalTimer: 0,
    lastGoal: null, // 'home' | 'away' | null
    crowdExcite: 0,
    confetti: [],
    events: [],
    time: 0,
    controlled: null,
    best: 0,
  };
  match.controlled = match.players.find((p) => p.team === HOME && p.number === 10);
  resetKickoff(match, HOME);
  return match;
}

/** Place both teams for a kick-off; `kicking` takes the ball at the centre. */
export function resetKickoff(match, kicking) {
  for (const team of [HOME, AWAY]) {
    const spots = kickoffSpots(team);
    match.players
      .filter((p) => p.team === team)
      .forEach((p, i) => {
        p.x = spots[i].x;
        p.y = spots[i].y;
        p.vx = 0;
        p.vy = 0;
        p.face = team.attack;
        p.stamina = 100;
      });
  }
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  match.ball = { x: cx, y: cy, vx: 0, vy: 0, z: 0, vz: 0 };
  match.carrier = match.players.find((p) => p.team === kicking && p.number === 10) ?? null;
  match.goalTimer = 0;
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.clock = MATCH_SECONDS;
  match.lastGoal = null;
  match.crowdExcite = 0;
  match.confetti = [];
  match.events = [];
  match.screen = SCREEN_PLAY;
  resetKickoff(match, HOME);
}

function nearestToBall(match) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return bestD < PLAYER_R + BALL_R + 6 ? best : null;
}

function movePlayer(match, p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
  } else {
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.face = dx === 0 ? p.face : Math.sign(dx);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p, PLAYER_R);
}

function updateCarrier(match, dt) {
  const c = match.carrier;
  if (!c) return;
  // The ball rides just ahead of the carrier, in the direction they face.
  const lead = PLAYER_R + BALL_R + 2;
  match.ball.x = c.x + c.face * lead;
  match.ball.y = c.y;
  match.ball.vx = c.vx * DRIBBLE_PUSH;
  match.ball.vy = c.vy * DRIBBLE_PUSH;
  match.ball.z = 0;
}

function trySteal(match, dt) {
  const c = match.carrier;
  if (!c) return;
  for (const p of match.players) {
    if (p.team === c.team || p === c) continue;
    if (dist(p.x, p.y, match.ball.x, match.ball.y) < PLAYER_R + BALL_R + 4) {
      // A defender needs a beat beside the carrier before the tackle lands.
      if (match.time - p.stealAt > 0.9) {
        p.stealAt = match.time;
        match.carrier = p;
        match.events.push({ type: 'steal', at: match.time });
        return;
      }
    }
  }
}

function shoot(match, shooter, aimX, aimY) {
  const goalX = shooter.team.attack > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2 + (aimY - (PITCH.y + PITCH.h / 2)) * 0.35;
  const dx = goalX - match.ball.x;
  const dy = goalY - match.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const power = SHOT_SPEED * (0.75 + Math.min(0.25, d / 2400));
  match.ball.vx = (dx / d) * power;
  match.ball.vy = (dy / d) * power;
  match.ball.vz = 260 + Math.min(160, d * 0.12);
  match.carrier = null;
  match.events.push({ type: 'shot', at: match.time, team: shooter.team });
}

function passBall(match, passer, aimX, aimY) {
  const target = pickPassTarget(passer, aimX, aimY, match.players);
  if (!target) return false;
  const dx = target.x - match.ball.x;
  const dy = target.y - match.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const lead = 0.35;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const ldx = tx - match.ball.x;
  const ldy = ty - match.ball.y;
  const ld = Math.hypot(ldx, ldy) || 1;
  match.ball.vx = (ldx / ld) * PASS_SPEED;
  match.ball.vy = (ldy / ld) * PASS_SPEED;
  match.ball.vz = 60;
  match.carrier = null;
  match.events.push({ type: 'pass', at: match.time, team: passer.team });
  return true;
}

/** One fixed step of play. `control` is {steer, sprint, shoot, pass, aim}. */
export function stepMatch(match, control) {
  match.time += STEP;
  if (match.screen === SCREEN_GOAL) {
    match.goalTimer -= STEP;
    match.crowdExcite = Math.max(0, match.crowdExcite - STEP * 0.35);
    updateConfetti(match, STEP);
    if (match.goalTimer <= 0) {
      resetKickoff(match, match.lastGoal === 'home' ? AWAY : HOME);
      match.screen = SCREEN_PLAY;
    }
    return;
  }
  if (match.screen !== SCREEN_PLAY) return;

  match.clock = Math.max(0, match.clock - STEP);
  match.crowdExcite = Math.max(0, match.crowdExcite - STEP * 0.12);
  updateConfetti(match, STEP);

  // The controlled striker: steer, sprint on stamina, shoot or pass on demand.
  const me = match.controlled;
  const wantSprint = control.sprint && me.stamina > 1;
  const speed = RUN_SPEED * (wantSprint ? SPRINT_MULT : 1) * (match.carrier === me ? 0.92 : 1);
  if (control.steer.x !== 0 || control.steer.y !== 0) {
    movePlayer(match, me, me.x + control.steer.x * 60, me.y + control.steer.y * 60, speed, STEP);
  } else {
    me.vx *= 0.8;
    me.vy *= 0.8;
  }
  me.stamina = Math.max(
    0,
    Math.min(100, me.stamina + (wantSprint ? -STAMINA_DRAIN : STAMINA_REGEN) * STEP),
  );

  // Everyone else follows the AI.
  for (const p of match.players) {
    if (p === me) continue;
    const move = decideMove(p, match);
    movePlayer(match, p, move.tx, move.ty, move.speed, STEP);
  }

  // Bodies never overlap.
  for (let i = 0; i < match.players.length; i++) {
    for (let j = i + 1; j < match.players.length; j++) {
      separatePlayers(match.players[i], match.players[j]);
    }
  }

  // The carrier acts on the player's orders.
  if (match.carrier === me) {
    if (control.shoot) shoot(match, me, control.aim.x, control.aim.y);
    else if (control.pass) passBall(match, me, control.aim.x, control.aim.y);
  } else if (match.carrier && match.carrier.team === HOME) {
    // An AI teammate with the ball: shoot when close, pass when pressed.
    const goalX = PITCH.x + PITCH.w;
    const dGoal = dist(match.carrier.x, match.carrier.y, goalX, PITCH.y + PITCH.h / 2);
    const foe = match.players.find(
      (p) => p.team === AWAY && dist(p.x, p.y, match.carrier.x, match.carrier.y) < 46,
    );
    if (dGoal < 300 && match.rng() < 0.5) {
      shoot(match, match.carrier, 1, (match.rng() - 0.5) * 160);
    } else if (foe) {
      passBall(match, match.carrier, 1, (match.rng() - 0.5) * 200);
    }
  } else if (match.carrier && match.carrier.team === AWAY) {
    // Away AI: shoot when close to your goal, else dribble and pass.
    const goalX = PITCH.x;
    const dGoal = dist(match.carrier.x, match.carrier.y, goalX, PITCH.y + PITCH.h / 2);
    if (dGoal < 290 && match.rng() < 0.45) {
      shoot(match, match.carrier, -1, (match.rng() - 0.5) * 160);
    } else if (match.rng() < 0.02) {
      passBall(match, match.carrier, -1, (match.rng() - 0.5) * 220);
    }
  }

  // The ball: dribble with its carrier, or fly free with friction and height.
  if (match.carrier) {
    updateCarrier(match, STEP);
    trySteal(match, STEP);
  } else {
    const b = match.ball;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    b.z += b.vz * STEP;
    b.vz -= 900 * STEP; // gravity pulls a rising shot back down
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
    const decay = Math.exp(-BALL_FRICTION * STEP);
    b.vx *= decay;
    b.vy *= decay;
    if (bounceBall(b)) match.events.push({ type: 'bounce', at: match.time });
    const near = nearestToBall(match);
    if (near && Math.hypot(b.vx, b.vy) < 420 && b.z < 26) {
      match.carrier = near;
      match.events.push({ type: 'trap', at: match.time, team: near.team });
    }
  }

  // A goal ends the move: celebrate, count it, restart at the centre.
  const goalSide = ballInGoal(match.ball);
  if (goalSide !== 0) {
    const scorer = goalSide === -1 ? 'home' : 'away';
    match.score[scorer] += 1;
    match.lastGoal = scorer;
    match.crowdExcite = 1;
    match.screen = SCREEN_GOAL;
    match.goalTimer = GOAL_PAUSE_SECONDS;
    spawnConfetti(match);
    match.events.push({ type: 'goal', at: match.time, team: scorer });
  }

  // Full time at 0:00.
  if (match.clock <= 0) {
    match.screen = SCREEN_OVER;
    match.events.push({ type: 'fulltime', at: match.time });
  }
}

function spawnConfetti(match) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const colours = ['#ffd23f', '#ff7a1a', '#ffffff', '#2f7fe0', '#7CFC98'];
  for (let i = 0; i < 90; i++) {
    match.confetti.push({
      x: cx + range(match.rng, -260, 260),
      y: cy + range(match.rng, -160, 160),
      vx: range(match.rng, -70, 70),
      vy: range(match.rng, 30, 160),
      colour: colours[Math.floor(match.rng() * colours.length)],
      size: range(match.rng, 4, 9),
      spin: range(match.rng, -6, 6),
      angle: range(match.rng, 0, Math.PI * 2),
    });
  }
}

function updateConfetti(match, dt) {
  for (const c of match.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
  match.confetti = match.confetti.filter((c) => c.y < PITCH.y + PITCH.h + 60);
}
