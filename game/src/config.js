// Tunables for Ember Strikers: pitch geometry, teams, match length and physics.
// One place for every number the other modules share, so a balance tweak lands here.

/** Logical pitch size; the renderer scales this to the window. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** The playable pitch rectangle (crowd stands sit outside it). */
export const PITCH = { x: 80, y: 110, w: 1120, h: 500 };
/** Goal mouths: centred vertically on the pitch, 24 px deep. */
export const GOAL = { half: 78, depth: 26 };

/** A two-minute match: short enough to finish, long enough for a comeback. */
export const MATCH_SECONDS = 120;
/** How long the GOAL! celebration freezes play before the next kick-off. */
export const GOAL_PAUSE_SECONDS = 2.6;

export const HOME = {
  name: 'Ember Foxes',
  short: 'EMB',
  shirt: '#ff7a1a',
  trim: '#ffd23f',
  attack: 1, // attacks the right-hand goal
};
export const AWAY = {
  name: 'Glacier Owls',
  short: 'GLA',
  shirt: '#2f7fe0',
  trim: '#bfe3ff',
  attack: -1, // attacks the left-hand goal
};

export const PLAYER_R = 13;
export const BALL_R = 7;
export const TEAM_SIZE = 5;

/** Base run speed (px/s) and the sprint multiplier while stamina lasts. */
export const RUN_SPEED = 235;
export const SPRINT_MULT = 1.5;
/** Stamina drains while sprinting and refills while walking. */
export const STAMINA_DRAIN = 26;
export const STAMINA_REGEN = 14;

/** Ball friction per fixed step and the kick strengths. */
export const BALL_FRICTION = 0.4; // per second, exponential decay
export const PASS_SPEED = 560;
export const SHOT_SPEED = 820;
export const DRIBBLE_PUSH = 0.86;

/** Fixed simulation step (seconds). */
export const STEP = 1 / 60;
