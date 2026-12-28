// Deterministic screenshot scenes (?shot=cover|delivery|sweep|house&seed=1).
// Each poses a real mid-match state — both teams' stones, a brush trail, the
// end, hammer and score on screen — and freezes it for the camera.

import { makeStone } from './physics-stones.js';
import { makeMatch, countShot } from './match-scoring.js';

function placed(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.delivered = true; s.angle = angle;
  return s;
}
function running(team, x, y, vx, vy, spin) {
  const s = placed(team, x, y, 1.2);
  s.vx = vx; s.vy = vy; s.spin = spin; s.moving = true;
  return s;
}
function brushTrail(state, fromX, toX, yBase, bend) {
  state.sweep.trail = [];
  for (let x = fromX; x <= toX; x += 0.22) {
    const t = (x - fromX) / (toX - fromX);
    state.sweep.trail.push({
      x, y: yBase + Math.sin(t * Math.PI) * bend + t * 0.18,
      life: 0.45 + t * 0.55, width: 0.42 + t * 0.22,
    });
  }
  state.sweep.spray = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    state.sweep.spray.push({
      x: toX + 0.3 + Math.sin(i * 12.9898) * 0.35,
      y: yBase + 0.2 + Math.cos(i * 78.233) * 0.42,
      vx: 0, vy: 0, life: 0.4 + t * 0.4,
    });
  }
  state.sweep.intensity = 0.92;
  state.sweep.phase = 2.4;
}
function baseScene(state, ends, end, score, endScores, hammer, shotNumber, thrown) {
  state.match = makeMatch(ends, hammer);
  state.match.end = end; state.match.score = [...score];
  state.match.endScores = endScores.map(s => [...s]);
  state.match.hammer = hammer; state.match.shotNumber = shotNumber;
  state.match.stonesThrown = [...thrown];
  state.overlay = null; state.frozen = true; state.time = 12.5;
  state.banner = ''; state.bannerUntil = 0;
}
function finishScene(state) {
  const shot = countShot(state.stones);
  state.shotCount = shot;
  state.countingIds = shot.counting.map(s => s.id);
}

export function applyShotScene(state, name) {
  if (name === 'cover') {
    baseScene(state, 8, 5, [4, 3], [[0, 2], [2, 0], [0, 1], [2, 0]], 1, 11, [6, 5]);
    const runner = running(0, 14.85, 1.05, 2.5, -0.12, -1);
    state.stones = [
      placed(0, 18.72, 0.38, 0.4),   // crimson shot stone
      placed(1, 19.48, -0.58, 2.1),  // azure second
      placed(0, 19.22, 1.02, 1.1),
      placed(1, 18.28, -1.08, 2.8),
      placed(0, 16.62, 0.52, 0.9),   // crimson guard
      placed(1, 15.95, -0.85, 1.9),  // azure guard
      placed(1, 20.15, 0.72, 0.2),
      placed(0, 17.55, -1.55, 2.4),
      runner,
    ];
    state.deliveredStone = runner; state.throwingTeam = 0; state.phase = 'sliding';
    state.lastPower = 0.52;
    brushTrail(state, 10.2, 15.25, 0.72, 0.34);
    state.sweep.callout = 'SWEEP!'; state.sweep.calloutUntil = 99;
    state.message = 'Sweeping hard — carry it past the guard to the button!';
    finishScene(state);
    return true;
  }
  if (name === 'delivery') {
    baseScene(state, 8, 3, [2, 2], [[2, 0], [0, 2]], 0, 6, [3, 3]);
    state.stones = [
      placed(1, 18.85, -0.30, 2.2), placed(0, 19.55, 0.62, 0.8),
      placed(1, 16.35, -0.45, 1.6), placed(0, 17.20, 1.35, 2.9),
      placed(1, 19.90, -1.15, 0.3), placed(0, 15.80, 0.95, 1.4),
    ];
    state.deliveredStone = null; state.throwingTeam = 0; state.phase = 'charge';
    state.chargePower = 0.50;
    state.aim = { call: 'draw', targetX: 18.9, targetY: 0.55, spin: -1,
                  suggestedPower: 0.52, freeAim: false };
    state.message = 'Draw called — broom on the four-foot, weight to the button.';
    finishScene(state);
    return true;
  }
  if (name === 'sweep') {
    baseScene(state, 8, 7, [5, 5], [[0, 2], [2, 0], [1, 0], [0, 2], [2, 0], [0, 1]], 1, 13, [7, 6]);
    const runner = running(0, 13.4, -0.55, 3.4, 0.10, 1);
    state.stones = [
      placed(1, 18.80, 0.25, 2.0), placed(0, 19.60, -0.75, 0.7),
      placed(1, 16.55, 0.35, 1.5), placed(0, 18.15, 1.15, 2.6),
      placed(1, 19.25, 1.05, 0.5), placed(0, 16.05, -1.05, 1.8),
      placed(1, 20.25, -0.35, 2.9),
      runner,
    ];
    state.deliveredStone = runner; state.throwingTeam = 0; state.phase = 'sliding';
    state.lastPower = 0.74;
    brushTrail(state, 8.2, 13.85, -0.78, -0.30);
    state.sweep.callout = 'SWEEP! SWEEP!'; state.sweep.calloutUntil = 99;
    state.message = 'Takeout weight — sweep to hold the line on their shot stone!';
    finishScene(state);
    return true;
  }
  if (name === 'house') {
    baseScene(state, 8, 8, [5, 4],
      [[0, 2], [2, 0], [1, 0], [0, 2], [2, 0], [0, 0], [0, 0]], 0, 16, [8, 8]);
    state.stones = [
      placed(0, 18.78, 0.22, 0.5), placed(0, 19.38, -0.52, 1.7),
      placed(1, 18.35, -0.95, 2.4), placed(1, 19.85, 0.68, 0.9),
      placed(0, 17.65, 1.05, 2.8), placed(1, 16.45, 0.30, 1.3),
      placed(0, 20.30, -0.85, 0.1), placed(1, 17.90, -1.60, 2.1),
    ];
    state.deliveredStone = null; state.throwingTeam = 0; state.phase = 'scoring';
    state.banner = 'CRIMSON COUNTS 2';
    state.bannerSub = 'End 8 · hammer passes to Azure';
    state.bannerUntil = 99;
    state.message = 'Two crimson stones closer than Azure\'s best — that is the end.';
    finishScene(state);
    return true;
  }
  return false;
}
