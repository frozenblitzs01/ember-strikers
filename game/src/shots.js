// The screenshot scenes behind ?shot=start|play|goal|end (with &seed=N).
// Each one plays the real rules forward from a seeded state and freezes a
// frame worth showing — no hand-drawn mockups, the game itself, staged.

import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, stepMatch } from './match.js';
import { PITCH } from './config.js';

/** A no-op control: the AI plays both sides while the scene is staged. */
const IDLE = { steer: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, aim: { x: 0, y: 0 } };

export function stageShot(name, match) {
  if (name === 'start') {
    match.screen = SCREEN_TITLE;
    return match.screen;
  }
  if (name === 'play') {
    // Kick off and let the AI play ~7 seconds, then freeze mid-attack:
    // the Foxes striker carrying the ball toward the Owls' box.
    match.screen = SCREEN_PLAY;
    for (let i = 0; i < 60 * 7; i++) stepMatch(match, IDLE);
    // A goal may have fallen during the warm-up: wipe it so this scene is
    // plain mid-match play, not a celebration.
    match.score = { home: 0, away: 0 };
    match.lastGoal = null;
    match.goalTimer = 0;
    match.crowdExcite = 0;
    match.confetti = [];
    match.screen = SCREEN_PLAY;
    const me = match.controlled;
    const cx = PITCH.x + PITCH.w * 0.72;
    const cy = PITCH.y + PITCH.h * 0.42;
    me.x = cx;
    me.y = cy;
    me.vx = 0;
    me.vy = 0;
    match.ball.x = cx + 18;
    match.ball.y = cy;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.z = 0;
    match.carrier = me;
    match.clock = 68;
    return match.screen;
  }
  if (name === 'goal') {
    // A goal already scored: the ball in the net, the crowd up, confetti falling.
    match.screen = SCREEN_PLAY;
    for (let i = 0; i < 60 * 3; i++) stepMatch(match, IDLE);
    match.score = { home: 1, away: 0 };
    match.lastGoal = 'home';
    match.ball.x = PITCH.x + PITCH.w + 12;
    match.ball.y = PITCH.y + PITCH.h / 2 + 20;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.z = 0;
    match.carrier = null;
    match.crowdExcite = 1;
    match.screen = SCREEN_GOAL;
    match.goalTimer = 2.2;
    for (let i = 0; i < 30; i++) stepMatch(match, IDLE);
    match.screen = SCREEN_GOAL; // keep the banner up for the shot
    match.goalTimer = 2.2;
    return match.screen;
  }
  if (name === 'end') {
    // Full time, Foxes ahead 2–1.
    match.score = { home: 2, away: 1 };
    match.clock = 0;
    match.screen = SCREEN_OVER;
    return match.screen;
  }
  return SCREEN_TITLE;
}
