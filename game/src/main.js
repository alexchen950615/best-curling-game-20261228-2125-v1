// Hammer & House — a complete curling match against Vera Frost.
// This module owns the state and the turn flow; physics, rules, the AI skip,
// sweeping, rendering, HUD, input and sound each live in their own file.

import { SHEET, TEAMS, DIFFICULTY, DEFAULT_SETTINGS } from './config.js';
import { makeRng, seedFromQuery } from './random.js';
import { makeStone, deliverStone, stepStones, anyStoneMoving,
         collectOutOfPlay, previewPath, stoneSpeed } from './physics-stones.js';
import { makeMatch, teamToThrow, endComplete, countShot, finishEnd,
         snapshotStones, guardZoneViolation, restoreStones } from './match-scoring.js';
import { planAiShot, suggestPlayerShot, expectedCurl } from './ai-skip.js';
import { makeSweepState, updateSweeping, sweepCallout } from './sweeping.js';
import { drawArena, drawSheet, drawStones, drawPlayers, drawAimGuide,
         drawHouseInset } from './sheet-render.js';
import { drawHud } from './hud.js';
import { attachInput } from './input.js';
import { makeAudio } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const rng = makeRng(seedFromQuery());
const audio = makeAudio();

const state = {
  time: 0, phase: 'aim', overlay: 'title', frozen: false,
  match: makeMatch(DEFAULT_SETTINGS.ends, 0),
  stones: [], deliveredStone: null, throwingTeam: 0,
  aim: { call: 'draw', pinX: SHEET.buttonX, pinY: 0.5, targetX: SHEET.buttonX,
         targetY: -0.3, spin: 1, suggestedPower: 0.52, freeAim: false },
  chargePower: 0, lastPower: 0, aiTimer: 0, aiPlan: null, phaseTimer: 0,
  sweep: makeSweepState(), shotCount: { team: -1, count: 0, counting: [] },
  countingIds: [], message: '', banner: '', bannerSub: '', bannerUntil: 0,
  settings: loadSettings(), record: loadRecord(),
  pointer: { x: 0, y: 0 }, pointerDown: false, hoverButton: null,
  beforeDelivery: null, deliveryShotNumber: 0, recordCounted: false,
};
audio.setEnabled(state.settings.sound);

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('hammer-house-settings') || '{}') };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
function saveSettings() {
  try { localStorage.setItem('hammer-house-settings', JSON.stringify(state.settings)); } catch { /* private mode */ }
}
function loadRecord() {
  try { return JSON.parse(localStorage.getItem('hammer-house-record') || '{"won":0,"lost":0}'); }
  catch { return { won: 0, lost: 0 }; }
}
function say(message) {
  state.message = message;
  if (statusLine) statusLine.textContent = message;
}
function showBanner(text, sub, seconds = 2.6) {
  state.banner = text; state.bannerSub = sub || '';
  state.bannerUntil = state.time + seconds;
}

// ---------- match flow ----------
function newMatch() {
  state.match = makeMatch(state.settings.ends, 0); // you start with hammer
  state.recordCounted = false;
  startEnd();
  say('End 1 — you have hammer. Vera throws first. Call your shot when it comes.');
}
function startEnd() {
  state.stones = [];
  state.deliveredStone = null;
  state.sweep.trail = []; state.sweep.spray = []; state.sweep.intensity = 0;
  beginTurn();
}
function beginTurn() {
  const m = state.match;
  state.throwingTeam = teamToThrow(m);
  refreshCount();
  if (state.throwingTeam === 1) {
    state.phase = 'aiThink';
    state.aiTimer = 1.15;
    state.aiPlan = planAiShot(m, state.stones, DIFFICULTY[state.settings.difficulty], rng);
    state.aim.targetX = state.aiPlan.targetX;
    state.aim.targetY = state.aiPlan.targetY - expectedCurl(state.aiPlan.power, state.aiPlan.spin) * 0.92;
    say(state.aiPlan.line);
  } else {
    state.phase = 'aim';
    callShot(state.aim.call, true);
    const left = 8 - m.stonesThrown[0];
    say(m.hammer === 0 && left === 1
      ? 'Last stone, with hammer — the end is yours to take.'
      : `Your stone ${9 - left} of 8. Aim the broom, hold to set weight.`);
  }
}
function refreshCount() {
  state.shotCount = countShot(state.stones);
  state.countingIds = state.shotCount.counting.map(s => s.id);
}

function callShot(callId, quiet = false) {
  state.aim.call = callId;
  const suggestion = suggestPlayerShot(callId, state.stones);
  state.aim.pinX = suggestion.targetX; state.aim.pinY = suggestion.targetY;
  state.aim.suggestedPower = suggestion.power;
  state.aim.freeAim = false;
  placeBroomForPin();
  if (!quiet) audio.click();
}
function placeBroomForPin() {
  state.aim.targetX = state.aim.pinX;
  state.aim.targetY = state.aim.pinY -
    expectedCurl(state.aim.suggestedPower, state.aim.spin) * 0.92;
}
function aimAngle() {
  return Math.atan2(state.aim.targetY, state.aim.targetX - SHEET.releaseX);
}

function beginCharge() {
  if (state.phase !== 'aim' || state.throwingTeam !== 0) return;
  state.phase = 'charge';
  state.chargePower = 0;
}
function releaseDelivery() {
  if (state.phase !== 'charge') return;
  deliver(0, aimAngle(), state.chargePower, state.aim.spin);
}
function deliver(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.releaseX, 0);
  state.beforeDelivery = snapshotStones(state.stones);
  state.deliveryShotNumber = state.match.shotNumber + 1;
  state.stones.push(stone);
  deliverStone(stone, angle, power, spin);
  state.deliveredStone = stone;
  state.throwingTeam = team;
  state.lastPower = power;
  state.phase = 'sliding';
  state.sweep.held = false; state.sweep.aiSweeping = false;
  audio.release();
  say(team === 0
    ? 'Stone away — hold mouse or SPACE to sweep!'
    : 'Vera delivers… watch the line.');
}

function settleDelivery() {
  const stone = state.deliveredStone;
  const out = collectOutOfPlay(state.stones);
  // Free-guard-zone protection: an early opponent guard may not be removed.
  const violation = guardZoneViolation(state.beforeDelivery || [], state.stones,
                                       stone, state.deliveryShotNumber);
  if (violation) {
    restoreStones(state.stones, state.beforeDelivery, stone);
    audio.hogWhistle();
    showBanner('FREE GUARD ZONE', 'That guard was protected — your stone comes off, theirs goes back.', 3);
    say('Free guard zone: the guard is restored and the delivered stone is removed.');
  } else {
    const hogged = out.find(o => o.stone.id === stone.id && o.reason === 'hog line');
    if (hogged) {
      audio.hogWhistle();
      showBanner('HOG LINE', 'The stone never crossed — it comes off the sheet.', 2.4);
      say('Hogged: short of the far hog line, stone removed.');
    } else if (out.length > 0) {
      say(`${out.length} stone${out.length > 1 ? 's' : ''} out of play (${out[0].reason}).`);
    }
  }
  state.match.shotNumber += 1;
  state.match.stonesThrown[stone.team] += 1;
  state.deliveredStone = null;
  state.sweep.aiSweeping = false;
  refreshCount();
  if (state.shotCount.team === 0 && stone.team === 0) audio.crowdCheer(state.shotCount.count >= 2);
  if (endComplete(state.match)) {
    state.phase = 'scoring';
    state.phaseTimer = 3.0;
    const shot = state.shotCount;
    if (shot.team >= 0) {
      showBanner(`${TEAMS[shot.team].name} COUNTS ${shot.count}`,
        `End ${state.match.end} · hammer to ${TEAMS[1 - shot.team].name}`, 3);
      audio.scoreChime(shot.count);
      if (shot.team === 0) audio.crowdCheer(shot.count >= 3);
    } else {
      showBanner('BLANK END', `Nobody counts — ${TEAMS[state.match.hammer].name} keeps hammer`, 3);
    }
  } else {
    beginTurn();
  }
}

function closeEnd() {
  const result = finishEnd(state.match, state.stones);
  if (state.match.finished) {
    state.phase = 'over';
    state.overlay = 'result';
    if (!state.recordCounted) {
      state.recordCounted = true;
      if (state.match.winner === 0) state.record.won += 1; else state.record.lost += 1;
      try { localStorage.setItem('hammer-house-record', JSON.stringify(state.record)); } catch { /* ignore */ }
    }
    if (state.match.winner === 0) audio.fanfare(); else audio.crowdCheer(false);
    say(`Match over: Crimson ${state.match.score[0]}, Azure ${state.match.score[1]}.`);
  } else {
    if (state.match.extraEnd && result) {
      showBanner('TIED — EXTRA END', 'One more end decides the match.', 2.8);
    }
    startEnd();
    say(`End ${state.match.end} — ${TEAMS[state.match.hammer].name} has hammer.`);
  }
}

// ---------- per-frame update ----------
function update(dt) {
  if (state.overlay === 'paused') return;
  state.time += dt;
  if (state.frozen) return;

  if (state.phase === 'charge') {
    const before = state.chargePower;
    state.chargePower = Math.min(1, state.chargePower + dt / 1.6);
    if (Math.floor(before * 10) !== Math.floor(state.chargePower * 10)) {
      audio.chargeTick(state.chargePower);
    }
  }
  if (state.phase === 'aiThink' && !state.overlay) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      const plan = state.aiPlan; state.aiPlan = null;
      deliver(1, plan.angle, plan.power, plan.spin);
      state.aiPlan = plan; // keep for sweep decisions
    }
  }
  if (state.phase === 'sliding') {
    const stone = state.deliveredStone;
    if (stone && stone.team === 1 && state.aiPlan) {
      // Vera's sweepers: carry a draw that is dying, hold a takeout's line.
      const plan = state.aiPlan;
      const projectedRest = stone.x + (stone.vx * stone.vx) / (2 * 0.82);
      state.sweep.aiSweeping =
        (plan.call !== 'takeout' && projectedRest < plan.targetX - 0.15 && stone.x > 8) ||
        (plan.call === 'takeout' && Math.abs(stone.y - plan.targetY) > 0.35 && stone.x > 10);
      if (state.sweep.aiSweeping && !state.sweep.callout) {
        sweepCallout(state.sweep, 'SWEEP!', state.time);
      }
    }
    const intensity = updateSweeping(state.sweep, dt, stone, rng);
    if (stone && stone.team === 0 && intensity > 0.75 && !state.sweep.callout) {
      sweepCallout(state.sweep, 'SWEEP! SWEEP!', state.time);
      audio.sweepShout();
    }
    const events = stepStones(state.stones, dt, intensity, stone ? stone.id : -1);
    for (const e of events) {
      audio.clack(e.strength);
      if (e.strength > 0.55) audio.crowdGasp();
    }
    audio.setRumble(stone && stone.moving ? stoneSpeed(stone) : 0, intensity);
    refreshCount();
    if (!anyStoneMoving(state.stones)) {
      audio.setRumble(0, 0);
      settleDelivery();
    }
  } else {
    updateSweeping(state.sweep, dt, null, rng);
    audio.setRumble(0, 0);
  }
  if (state.phase === 'scoring' && !state.overlay) {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) closeEnd();
  }
}

function render() {
  drawArena(ctx, state.time);
  drawSheet(ctx, state);
  if ((state.phase === 'aim' || state.phase === 'charge') &&
      state.throwingTeam === 0 && state.settings.guide && !state.overlay) {
    const power = state.phase === 'charge' ? Math.max(0.08, state.chargePower)
                                           : state.aim.suggestedPower;
    drawAimGuide(ctx, previewPath(state.stones, aimAngle(), power, state.aim.spin), 0);
  }
  drawStones(ctx, state);
  drawPlayers(ctx, state);
  drawHouseInset(ctx, state);
  drawHud(ctx, state);
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---------- actions from input ----------
const actions = {
  unlockAudio() { audio.unlock(); },
  beginCharge, releaseDelivery, callShot,
  nudgeAim(dy, dx = 0) {
    if (state.phase !== 'aim' || state.throwingTeam !== 0) return;
    state.aim.targetY = Math.max(-3.1, Math.min(3.1, state.aim.targetY + dy));
    state.aim.targetX = Math.max(10, Math.min(21, state.aim.targetX + dx));
    state.aim.freeAim = true;
  },
  flipSpin() {
    state.aim.spin *= -1;
    if (!state.aim.freeAim) placeBroomForPin();
    audio.click();
    say(state.aim.spin > 0 ? 'In-turn handle — stone curls toward the bottom.'
                           : 'Out-turn handle — stone curls toward the top.');
  },
  button(id) {
    audio.unlock(); audio.click();
    if (id === 'play') { state.overlay = null; newMatch(); }
    else if (id === 'rematch') { state.overlay = null; newMatch(); }
    else if (id === 'help') { state.helpFrom = state.overlay; state.overlay = 'help'; }
    else if (id === 'pause') state.overlay = 'paused';
    else if (id === 'closeOverlay') {
      if (state.overlay === 'help' && state.helpFrom === 'title') state.overlay = 'title';
      else state.overlay = state.phase === 'over' ? 'result' : null;
      state.helpFrom = null;
    }
    else if (id === 'sound') {
      state.settings.sound = !state.settings.sound;
      audio.setEnabled(state.settings.sound); saveSettings();
    }
    else if (id === 'guide') { state.settings.guide = !state.settings.guide; saveSettings(); }
    else if (id === 'spin') actions.flipSpin();
    else if (id === 'newMatch') { state.overlay = 'title'; }
    else if (id.startsWith('call:')) callShot(id.slice(5));
    else if (id.startsWith('ends:')) { state.settings.ends = Number(id.slice(5)); saveSettings(); }
    else if (id.startsWith('diff:')) { state.settings.difficulty = id.slice(5); saveSettings(); }
    if (id === 'play' || id === 'rematch') state.started = true;
  },
};
attachInput(canvas, state, actions);

// ---------- boot: screenshot scene, self-test, or the title screen ----------
const query = new URLSearchParams(location.search);
if (query.get('shot')) {
  applyShotScene(state, query.get('shot'));
  state.started = true;
} else if (query.get('selftest')) {
  runSelfTest();
} else {
  // A dressed sheet behind the title, so the rink is alive before play.
  applyShotScene(state, 'cover');
  state.frozen = false; state.overlay = 'title';
  state.phase = 'aim'; state.deliveredStone = null;
  state.sweep.intensity = 0; state.sweep.callout = '';
  state.message = '';
}
requestAnimationFrame(frame);

// ---------- headless self-test (?selftest=1) and debug API ----------
function simulateDelivery(stones, team, angle, power, spin, sweep) {
  const stone = makeStone(team, SHEET.releaseX, 0);
  stones.push(stone);
  deliverStone(stone, angle, power, spin);
  let guard = 0;
  while (anyStoneMoving(stones) && guard++ < 60 * 30) {
    stepStones(stones, 1 / 60, sweep, stone.id);
  }
  collectOutOfPlay(stones);
  return stone;
}
function runSelfTest() {
  const results = [];
  const check = (name, ok, detail) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail || ''}`);

  { // a draw reaches the house and curls sideways
    const stones = [];
    const s = simulateDelivery(stones, 0, 0, 0.52, 1, 0);
    check('delivery-moves', s.x > 16, `rest x=${s.x.toFixed(2)}`);
    check('curl-bends', Math.abs(s.y) > 0.35, `rest y=${s.y.toFixed(2)}`);
  }
  { // sweeping carries the same weight farther
    const plain = simulateDelivery([], 0, 0, 0.46, 0, 0);
    const swept = simulateDelivery([], 0, 0, 0.46, 0, 1);
    check('sweep-carries', swept.x > plain.x + 1.2,
      `plain=${plain.x.toFixed(2)} swept=${swept.x.toFixed(2)}`);
  }
  { // a takeout removes the shot stone
    const stones = [];
    const victim = makeStone(1, SHEET.buttonX, 0);
    victim.delivered = true; stones.push(victim);
    simulateDelivery(stones, 0, 0, 0.78, 0, 0);
    check('takeout-collision', victim.removed || Math.hypot(victim.x - SHEET.buttonX, victim.y) > 1.2,
      `victim at ${victim.x.toFixed(2)},${victim.y.toFixed(2)} removed=${victim.removed}`);
  }
  { // scoring and hammer
    const match = makeMatch(2, 0);
    const stones = [];
    const a = makeStone(0, SHEET.buttonX - 0.3, 0.2); a.delivered = true;
    const b = makeStone(0, SHEET.buttonX + 0.5, -0.4); b.delivered = true;
    const c = makeStone(1, SHEET.buttonX + 1.0, 0.9); c.delivered = true;
    stones.push(a, b, c);
    const shot = countShot(stones);
    check('scoring-count', shot.team === 0 && shot.count === 2, `count=${shot.count}`);
    const result = finishEnd(match, stones);
    check('hammer-passes', match.hammer === 1 && result.gained[0] === 2,
      `hammer=${match.hammer} score=${match.score}`);
  }
  { // free guard zone restores a protected guard
    const guard = makeStone(1, 16.4, 0.2); guard.delivered = true;
    const stones = [guard];
    const before = snapshotStones(stones);
    const delivered = simulateDelivery(stones, 0, Math.atan2(0.2, 16.4 - SHEET.releaseX), 0.8, 0, 0);
    const violation = guardZoneViolation(before, stones, delivered, 3);
    check('free-guard-zone', !!violation, `guard removed=${guard.removed}`);
    if (violation) restoreStones(stones, before, delivered);
    check('guard-restored', !guard.removed && delivered.removed, '');
  }
  { // the AI skip plans a legal shot
    const match = makeMatch(8, 1);
    const plan = planAiShot(match, [], DIFFICULTY.league, makeRng(42));
    check('ai-plans', plan.power > 0.2 && plan.power < 0.95, `call=${plan.call} power=${plan.power.toFixed(2)}`);
  }
  { // a whole match, both skips simulated, finishes with a winner
    const match = makeMatch(4, 0);
    const simRng = makeRng(20261229);
    let ends = 0;
    while (!match.finished && ends < 8) {
      const stones = [];
      while (!endComplete(match)) {
        const team = teamToThrow(match);
        if (team === 1) {
          const plan = planAiShot(match, stones, DIFFICULTY.league, simRng);
          simulateDelivery(stones, 1, plan.angle, plan.power, plan.spin, 0.4);
        } else {
          const suggestion = suggestPlayerShot(rngPickCall(match, stones), stones);
          const spin = suggestion.targetY >= 0 ? 1 : -1;
          const broomY = suggestion.targetY - expectedCurl(suggestion.power, spin) * 0.92;
          const angle = Math.atan2(broomY, suggestion.targetX - SHEET.releaseX) +
            simRng.gauss(0.005);
          simulateDelivery(stones, 0, angle, suggestion.power + simRng.gauss(0.02), spin, 0.4);
        }
        match.shotNumber += 1; match.stonesThrown[team] += 1;
      }
      finishEnd(match, stones);
      ends += 1;
    }
    check('match-completes', match.finished && match.winner >= 0,
      `score=${match.score} ends=${ends} winner=${match.winner}`);
  }
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  const pre = document.createElement('pre');
  pre.id = 'selftest-results';
  pre.textContent = `SELFTEST ${failed === 0 ? 'ALL PASS' : failed + ' FAILED'}\n` + results.join('\n');
  document.body.appendChild(pre);
  document.title = `selftest:${failed === 0 ? 'pass' : 'fail'}`;
}
function rngPickCall(match, stones) {
  const shot = countShot(stones);
  if (shot.team === 1) return 'takeout';
  if (shot.team === 0 && match.shotNumber >= 4) return 'guard';
  return 'draw';
}

window.__game = {
  state, newMatch, callShot, beginCharge, releaseDelivery, deliver,
  simulateDelivery, countShot,
  version: 'hammer-and-house-1.0',
};
