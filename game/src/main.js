// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, goal, paused and full time.
//
// ?seed=N fixes the random bounces. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT } from './input.js';
import { createMatch, startMatch, stepMatch, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './match.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const match = createMatch(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const screen = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  void screen;
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastGoalSeen = null;

  function kickOff() {
    startMatch(match);
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(1);
    announce('Kick-off. Ember Foxes against Glacier Owls.');
  }

  function playStep(control) {
    const before = match.events.length;
    stepMatch(match, control);
    for (let i = before; i < match.events.length; i++) {
      const ev = match.events[i];
      if (ev.type === 'shot' || ev.type === 'pass') audio.kick();
      if (ev.type === 'bounce') audio.bounce();
      if (ev.type === 'goal') {
        audio.cheer();
        audio.whistle(1);
        const scorer = ev.team === 'home' ? 'Ember Foxes' : 'Glacier Owls';
        announce(`Goal! ${scorer} score. ${match.score.home} to ${match.score.away}.`);
      }
      if (ev.type === 'fulltime') {
        audio.whistle(3);
        announce(`Full time. Ember Foxes ${match.score.home}, Glacier Owls ${match.score.away}.`);
      }
    }
    if (match.screen === SCREEN_GOAL && lastGoalSeen !== match.lastGoal) {
      lastGoalSeen = match.lastGoal;
    }
    if (match.screen === SCREEN_OVER) screen = SCREEN_OVER;
    else if (match.screen === SCREEN_GOAL) screen = SCREEN_GOAL;
    else screen = SCREEN_PLAY;
  }

  function frame(now) {
    let actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) kickOff();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      const dt = Math.min(MAX_FRAME, (now - last) / 1000);
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 12) {
        const steer = input.steer();
        const mouse = input.mouse();
        const aim = mouse.inside ? mouse : { x: match.ball.x + 400, y: match.ball.y };
        playStep({
          steer,
          sprint: input.sprinting(),
          shoot: Boolean(actions & ACTION_SHOOT),
          pass: Boolean(actions & ACTION_PASS),
          aim,
        });
        actions &= ~(ACTION_SHOOT | ACTION_PASS);
        accumulator -= STEP;
        guard += 1;
      }
      if (guard >= 12) accumulator = 0;
    }
    last = now;
    renderer.draw(match, 0);
    requestAnimationFrame(frame);
  }

  // A click anywhere starts the match from the title or full-time screens.
  canvas.addEventListener('mousedown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) kickOff();
  });

  announce('Ember Strikers. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
