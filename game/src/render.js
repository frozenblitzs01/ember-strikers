// Everything the eye sees: the striped pitch and its markings, the crowd in
// the stands, the two teams, the ball with its shadow, the scoreboard and the
// title / goal / full-time screens. Pure drawing from the match state.

import {
  AWAY, BALL_R, GOAL, HOME, PITCH, PLAYER_R, VIEW_H, VIEW_W,
} from './config.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './match.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

const CROWD_COLOURS = ['#ff5d5d', '#ffd23f', '#7CFC98', '#6ec6ff', '#ff9ff3', '#ffffff', '#ffa94d'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  // Two stands of spectators, one above and one below the pitch.
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 96; i++) {
      crowd.push({
        x: 30 + (i / 95) * (VIEW_W - 60) + (row % 2) * 5,
        yTop: 18 + row * 18,
        yBottom: VIEW_H - 22 - row * 18,
        colour: CROWD_COLOURS[(i * 7 + row * 3) % CROWD_COLOURS.length],
        phase: (i * 0.37 + row) % (Math.PI * 2),
      });
    }
  }

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    canvas.width = Math.round(VIEW_W * scale * window.devicePixelRatio);
    canvas.height = Math.round(VIEW_H * scale * window.devicePixelRatio);
    canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
    canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawCrowd(match) {
    const jump = match.crowdExcite * 9;
    for (const fan of crowd) {
      const bounce = Math.abs(Math.sin(match.time * 6 + fan.phase)) * jump;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.yTop - bounce, 4, 0, Math.PI * 2);
      ctx.arc(fan.x, fan.yBottom - bounce, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Grass stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 168), PITCH.y + 92, 168, PITCH.h - 184);
      ctx.strokeRect(Math.min(x0, x0 + dir * 66), PITCH.y + 158, 66, PITCH.h - 316);
      ctx.beginPath();
      ctx.arc(x0 + dir * 118, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 118, PITCH.y + PITCH.h / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    // Goals: white frames with a net mesh, standing just outside the pitch.
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const outer = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(outer, outer + GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(Math.min(outer, outer + GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(outer + (GOAL.depth * i) / 4, cy - GOAL.half);
        ctx.lineTo(outer + (GOAL.depth * i) / 4, cy + GOAL.half);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.min(outer, outer + GOAL.depth), cy - GOAL.half + (GOAL.half * 2 * i) / 6);
        ctx.lineTo(Math.min(outer, outer + GOAL.depth) + GOAL.depth, cy - GOAL.half + (GOAL.half * 2 * i) / 6);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(p, isControlled) {
    const team = p.team;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + PLAYER_R - 2, PLAYER_R, PLAYER_R * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      // A small arrow above the controlled striker.
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER_R - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER_R - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.face * (PLAYER_R + 3), p.y);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
  }

  function drawBall(match) {
    const b = match.ball;
    const lift = b.z * 0.55;
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + BALL_R * 0.6, BALL_R * (1 - Math.min(0.4, b.z / 400)), BALL_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - 4, by - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(b.x + 4, by - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(b.x, by + 4.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(match) {
    for (const c of match.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
  }

  function drawScoreboard(match) {
    const cx = VIEW_W / 2;
    const mins = Math.floor(match.clock / 60);
    const secs = Math.floor(match.clock % 60);
    const clock = `${mins}:${String(secs).padStart(2, '0')}`;
    ctx.fillStyle = 'rgba(8,20,12,0.85)';
    roundRect(cx - 210, 8, 420, 44, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(cx - 210, 8, 420, 44, 10);
    ctx.stroke();
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = HOME.shirt;
    ctx.fillText(HOME.short, cx - 172, 31);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${match.score.home} - ${match.score.away}`, cx - 78, 31);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(clock, cx + 62, 31);
    ctx.fillStyle = AWAY.shirt;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(AWAY.short, cx + 172, 31);
  }

  function drawStamina(match) {
    const me = match.controlled;
    const x = 24;
    const y = VIEW_H - 100;
    ctx.fillStyle = 'rgba(8,20,12,0.8)';
    roundRect(x - 8, y - 8, 224, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', x, y + 7);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(x + 62, y, 140, 12, 6);
    ctx.fill();
    ctx.fillStyle = me.stamina > 25 ? '#7CFC98' : '#ff5d5d';
    roundRect(x + 62, y, Math.max(0, 140 * (me.stamina / 100)), 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move · Shift sprint · Space shoot · X pass · P pause', x + 224, y + 7);
  }

  function banner(text, sub, colour) {
    ctx.fillStyle = 'rgba(8,20,12,0.72)';
    ctx.fillRect(0, VIEW_H / 2 - 74, VIEW_W, 148);
    ctx.fillStyle = colour;
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - 18);
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 38);
    }
  }

  function panel(title, lines, hint) {
    ctx.fillStyle = 'rgba(8,20,12,0.78)';
    roundRect(VIEW_W / 2 - 340, VIEW_H / 2 - 170, 680, 340, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    roundRect(VIEW_W / 2 - 340, VIEW_H / 2 - 170, 680, 340, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 58 + i * 32);
    });
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H / 2 + 132);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    draw(match, best) {
      const scale = canvas.width / VIEW_W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#12351d';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawCrowd(match);
      drawPitch();
      if (match.screen !== SCREEN_TITLE) {
        const sorted = [...match.players].sort((a, b) => a.y - b.y);
        for (const p of sorted) drawPlayer(p, p === match.controlled && match.screen === SCREEN_PLAY);
        drawBall(match);
        drawConfetti(match);
      } else {
        // Title screen: both teams lined up at kick-off behind the panel.
        const sorted = [...match.players].sort((a, b) => a.y - b.y);
        for (const p of sorted) drawPlayer(p, false);
        drawBall(match);
      }
      drawScoreboard(match);
      if (match.screen === SCREEN_PLAY || match.screen === SCREEN_GOAL) drawStamina(match);
      if (match.screen === SCREEN_TITLE) {
        panel('EMBER STRIKERS', [
          'Ember Foxes vs Glacier Owls — 5-a-side, 2:00 on the clock.',
          'You are #10, the Foxes striker. Shape the move, then finish it.',
          'Pass with X, shoot with Space or a click, sprint with Shift.',
          'Most goals when the whistle blows takes the cup.',
        ], 'Press Enter or click to kick off');
      } else if (match.screen === SCREEN_GOAL) {
        const scorer = match.lastGoal === 'home' ? HOME.name : AWAY.name;
        banner('GOAL!', `${scorer} score — ${match.score.home} : ${match.score.away}`, '#ffd23f');
      } else if (match.screen === SCREEN_PAUSED) {
        panel('PAUSED', ['Take a breath. The Foxes wait for you.'], 'Press P to resume');
      } else if (match.screen === SCREEN_OVER) {
        const { home, away } = match.score;
        const result = home > away ? 'FOXES WIN!' : home < away ? 'OWLS WIN' : 'A DRAW';
        const detail = home > away
          ? 'The cup is yours. The crowd chants your number.'
          : home < away
            ? 'The Owls take it this time. Run it back.'
            : 'Honours even — nobody could break the deadlock.';
        panel('FULL TIME', [`${HOME.short} ${home} : ${away} ${AWAY.short}`, result, detail], 'Press Enter to play again');
      }
      void best;
    },
  };
}
