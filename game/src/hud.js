// Everything around the ice: the scoreboard in the sport's own spirit (ends
// across, hammer marked, running total), shot-call buttons, the weight meter,
// turn banner, and the title / help / result overlays.

import { TEAMS, SHOT_CALLS, DIFFICULTY } from './config.js';
import { VIEW, roundRect } from './sheet-render.js';
import { stonesLeftInEnd } from './match-scoring.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

// Clickable regions, rebuilt from state so drawing and input never disagree.
export function layoutButtons(state) {
  const buttons = [];
  if (state.overlay === 'title') {
    buttons.push(btn('play', 490, 470, 300, 64, '▶  PLAY THE MATCH'));
    [4, 8, 10].forEach((ends, i) =>
      buttons.push(btn(`ends:${ends}`, 430 + i * 150, 566, 130, 44, `${ends} ends`,
        state.settings.ends === ends)));
    Object.keys(DIFFICULTY).forEach((key, i) =>
      buttons.push(btn(`diff:${key}`, 400 + i * 170, 626, 155, 44, DIFFICULTY[key].label,
        state.settings.difficulty === key)));
    buttons.push(btn('help', 565, 690, 150, 42, 'How to play'));
    return buttons;
  }
  if (state.overlay === 'help' || state.overlay === 'paused' || state.overlay === 'result') {
    if (state.overlay === 'result') buttons.push(btn('rematch', 490, 560, 300, 60, '↻  REMATCH'));
    buttons.push(btn('closeOverlay', 565, state.overlay === 'result' ? 640 : 660, 150, 46,
      state.overlay === 'paused' ? 'Resume' : 'Back'));
    return buttons;
  }
  SHOT_CALLS.forEach((call, i) => {
    buttons.push(btn(`call:${call.id}`, 36 + i * 150, 512, 140, 52,
      `${call.key} · ${call.label}`, state.aim.call === call.id));
  });
  buttons.push(btn('spin', 648, 512, 128, 52,
    state.aim.spin > 0 ? '↻ In-turn' : '↺ Out-turn'));
  buttons.push(btn('guide', 788, 512, 128, 52,
    state.settings.guide ? 'Guide: on' : 'Guide: off', state.settings.guide));
  const px = VIEW.panelX + 8;
  buttons.push(btn('help', px, 648, 140, 42, '?  Help'));
  buttons.push(btn('pause', px + 152, 648, 140, 42, '❚❚  Pause'));
  buttons.push(btn('sound', px, 700, 140, 42, state.settings.sound ? '♪ Sound on' : '♪ Sound off'));
  buttons.push(btn('newMatch', px + 152, 700, 140, 42, '↻ New match'));
  return buttons;
}
function btn(id, x, y, w, h, label, active = false) { return { id, x, y, w, h, label, active }; }
export function buttonAt(buttons, x, y) {
  return buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawShotControls(ctx, state);
  drawScoreboard(ctx, state);
  drawSidePanel(ctx, state);
  for (const b of layoutButtons(state)) {
    if (state.overlay) continue; // overlays draw their own buttons on top
    drawButton(ctx, b, state);
  }
  if (state.banner && state.time < state.bannerUntil) drawBanner(ctx, state);
  if (state.overlay === 'title') drawTitle(ctx, state);
  if (state.overlay === 'help') drawHelp(ctx, state);
  if (state.overlay === 'paused') drawPaused(ctx, state);
  if (state.overlay === 'result') drawResult(ctx, state);
  if (state.overlay) for (const b of layoutButtons(state)) drawButton(ctx, b, state);
}

function drawTopBar(ctx, state) {
  const m = state.match;
  panel(ctx, 24, 14, 1232, 84, 'rgba(10,24,42,0.92)');
  // Title plate.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e'; ctx.font = `900 34px ${FONT}`;
  ctx.fillText('HAMMER & HOUSE', 44, 54);
  ctx.fillStyle = '#b9d6ee'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText('C U R L I N G', 46, 80);
  // End and hammer, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 40px ${FONT}`;
  const endText = m.extraEnd && m.end > m.totalEnds - 1
    ? `EXTRA END` : `END ${Math.min(m.end, m.totalEnds)} / ${m.totalEnds}`;
  ctx.fillText(endText, 640, 56);
  const hammerTeam = TEAMS[m.hammer];
  ctx.font = `700 19px ${FONT}`; ctx.fillStyle = hammerTeam.handle;
  ctx.fillText(`🔨 ${hammerTeam.name} HAS HAMMER`, 640, 84);
  // Score, right: crimson number, azure number, both unmissable.
  ctx.textAlign = 'right';
  ctx.font = `900 52px ${FONT}`;
  ctx.fillStyle = TEAMS[0].handle;
  ctx.fillText(String(m.score[0]), 1058, 68);
  ctx.fillStyle = '#8fb8d8'; ctx.font = `700 30px ${FONT}`;
  ctx.fillText('–', 1086, 64);
  ctx.textAlign = 'left'; ctx.font = `900 52px ${FONT}`;
  ctx.fillStyle = TEAMS[1].handle;
  ctx.fillText(String(m.score[1]), 1106, 68);
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = TEAMS[0].handle; ctx.textAlign = 'right';
  ctx.fillText('CRIMSON (YOU)', 1058, 90);
  ctx.fillStyle = TEAMS[1].handle; ctx.textAlign = 'left';
  ctx.fillText('AZURE · VERA', 1106, 90);
}

function drawShotControls(ctx, state) {
  ctx.textAlign = 'left'; ctx.fillStyle = '#b9d6ee'; ctx.font = `700 14px ${FONT}`;
  ctx.fillText('SHOT CALL', 38, 504);
  ctx.fillText('HANDLE', 650, 504);
  ctx.fillText('AIM GUIDE', 790, 504);
  drawPowerMeter(ctx, state);
  drawStonesRemaining(ctx, state);
  // Message line: what just happened / what to do next.
  ctx.fillStyle = '#ffffff'; ctx.font = `600 20px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(state.message || '', 38, 688);
}

function drawPowerMeter(ctx, state) {
  const x = 36, y = 586, w = 880, h = 34;
  ctx.fillStyle = '#b9d6ee'; ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(state.phase === 'charge' ? 'WEIGHT — release to deliver!' : 'WEIGHT  (hold mouse / space, release to deliver)', x, y - 8);
  panel(ctx, x, y, w, h, 'rgba(10,24,42,0.92)');
  const zones = [
    [0.00, 0.36, '#3a6ea8', 'GUARD'], [0.36, 0.62, '#2e9e6b', 'DRAW'],
    [0.62, 0.84, '#e8a13a', 'HIT'], [0.84, 1.00, '#c1272d', 'PEEL'],
  ];
  for (const [a, b, colour, label] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(x + 3 + a * (w - 6), y + 3, (b - a) * (w - 6), h - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(label, x + 3 + (a + b) / 2 * (w - 6), y + h / 2 + 5);
  }
  // Suggested weight for the called shot.
  const sugX = x + 3 + state.aim.suggestedPower * (w - 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(sugX, y - 2); ctx.lineTo(sugX - 7, y - 13); ctx.lineTo(sugX + 7, y - 13);
  ctx.closePath(); ctx.fill();
  // Live charge needle.
  if (state.phase === 'charge' || state.phase === 'sliding') {
    const p = state.phase === 'charge' ? state.chargePower : state.lastPower;
    const nx = x + 3 + p * (w - 6);
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(nx - 3, y - 4, 6, h + 8);
    ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = '#17304d';
    ctx.fillText(`${Math.round(p * 100)}`, nx + 24, y + h / 2 + 6);
  }
}

function drawStonesRemaining(ctx, state) {
  const x = 36, y = 640;
  ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'left';
  TEAMS.forEach((team, t) => {
    const left = stonesLeftInEnd(state.match, t);
    ctx.fillStyle = team.handle;
    ctx.fillText(team.short, x + t * 300, y + 5);
    for (let i = 0; i < 8; i++) {
      const cx = x + 52 + t * 300 + i * 26;
      ctx.beginPath(); ctx.arc(cx, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? team.handle : 'rgba(140,165,190,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  });
  ctx.fillStyle = '#b9d6ee';
  ctx.fillText('stones left this end', x + 612, y + 5);
}

function drawScoreboard(ctx, state) {
  const m = state.match;
  const x = 36, y = 706, w = 880;
  const cols = Math.max(m.totalEnds, m.endScores.length);
  const labelW = 150, totalW = 74;
  const colW = (w - labelW - totalW) / cols;
  panel(ctx, x, y, w, 80, 'rgba(10,24,42,0.92)');
  ctx.textAlign = 'center'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#8fb8d8';
  for (let e = 0; e < cols; e++) {
    const cx = x + labelW + colW * (e + 0.5);
    ctx.fillStyle = e + 1 === m.end && !m.finished ? '#ffd23e' : '#8fb8d8';
    ctx.fillText(e >= 8 && m.extraEnd ? 'EX' : String(e + 1), cx, y + 20);
  }
  ctx.fillStyle = '#8fb8d8'; ctx.fillText('TOTAL', x + w - totalW / 2, y + 20);
  TEAMS.forEach((team, t) => {
    const ry = y + 34 + t * 24;
    ctx.textAlign = 'left'; ctx.font = `800 16px ${FONT}`; ctx.fillStyle = team.handle;
    ctx.fillText(`${m.hammer === t ? '🔨 ' : '    '}${team.name}`, x + 12, ry + 5);
    ctx.textAlign = 'center'; ctx.font = `700 17px ${FONT}`;
    for (let e = 0; e < cols; e++) {
      const gained = m.endScores[e] ? m.endScores[e][t] : null;
      const cx = x + labelW + colW * (e + 0.5);
      if (gained === null) { ctx.fillStyle = 'rgba(150,180,210,0.4)'; ctx.fillText('·', cx, ry + 5); }
      else if (gained === 0) { ctx.fillStyle = '#7d99b5'; ctx.fillText('0', cx, ry + 5); }
      else { ctx.fillStyle = '#ffffff'; ctx.fillText(String(gained), cx, ry + 5); }
    }
    ctx.font = `900 21px ${FONT}`; ctx.fillStyle = '#ffd23e';
    ctx.fillText(String(m.score[t]), x + w - totalW / 2, ry + 6);
  });
}

function drawSidePanel(ctx, state) {
  const px = VIEW.panelX;
  panel(ctx, px, 470, VIEW.panelW, 168, 'rgba(10,24,42,0.92)');
  const m = state.match;
  const throwing = TEAMS[state.throwingTeam];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb8d8'; ctx.font = `700 13px ${FONT}`;
  ctx.fillText(state.phase === 'sliding' ? 'STONE RUNNING' : 'TO THROW', px + 16, 494);
  ctx.fillStyle = throwing.handle; ctx.font = `900 26px ${FONT}`;
  ctx.fillText(state.throwingTeam === 0 ? 'CRIMSON — YOU' : 'AZURE — VERA', px + 16, 524);
  ctx.fillStyle = '#dceefc'; ctx.font = `600 16px ${FONT}`;
  const shotNo = Math.min(16, m.shotNumber + 1);
  ctx.fillText(`Stone ${shotNo} of 16 · ${m.hammer === state.throwingTeam ? 'with hammer 🔨' : 'without hammer'}`, px + 16, 548);
  const shot = state.shotCount;
  ctx.font = `700 17px ${FONT}`;
  if (shot && shot.team >= 0) {
    ctx.fillStyle = TEAMS[shot.team].handle;
    ctx.fillText(`${TEAMS[shot.team].name} counting ${shot.count}`, px + 16, 576);
  } else {
    ctx.fillStyle = '#8fb8d8';
    ctx.fillText('House is empty — blank end so far', px + 16, 576);
  }
  // Sweep meter.
  ctx.fillStyle = '#8fb8d8'; ctx.font = `700 13px ${FONT}`;
  ctx.fillText(state.phase === 'sliding' && state.throwingTeam === 0
    ? 'SWEEP!  hold mouse / space' : 'SWEEPING', px + 16, 604);
  panel(ctx, px + 16, 612, VIEW.panelW - 32, 16, 'rgba(30,55,85,0.9)');
  const sw = state.sweep.intensity;
  ctx.fillStyle = sw > 0.7 ? '#ffd23e' : '#57b6e8';
  if (sw > 0.01) { roundRect(ctx, px + 18, 614, (VIEW.panelW - 36) * sw, 12, 6); ctx.fill(); }
  if (state.sweep.callout && state.time < state.sweep.calloutUntil) {
    ctx.font = `900 36px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,20,38,0.85)';
    ctx.fillText(state.sweep.callout, 477, 223);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(state.sweep.callout, 476, 220);
  }
}

function drawBanner(ctx, state) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, (state.bannerUntil - state.time) / 0.4);
  panel(ctx, 150, 212, 580, 92, 'rgba(8,20,38,0.94)');
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5;
  roundRect(ctx, 150, 212, 580, 92, 14); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `900 38px ${FONT}`;
  ctx.fillText(state.banner, 440, 260);
  if (state.bannerSub) {
    ctx.fillStyle = '#b9d6ee'; ctx.font = `600 19px ${FONT}`;
    ctx.fillText(state.bannerSub, 440, 290);
  }
  ctx.restore();
}

function drawButton(ctx, b, state) {
  const hover = state.hoverButton === b.id;
  ctx.fillStyle = b.active ? '#ffd23e' : hover ? '#2a4d75' : '#173a5e';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  ctx.strokeStyle = b.active ? '#fff3c4' : 'rgba(159,198,232,0.55)';
  ctx.lineWidth = 1.8; roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
  ctx.fillStyle = b.active ? '#17304d' : '#eaf4fd';
  ctx.font = `800 ${b.h > 56 ? 24 : 17}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.h > 56 ? 8 : 6));
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,12,24,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 118, 680, 640, 'rgba(9,22,40,0.96)');
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  roundRect(ctx, 300, 118, 680, 640, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e'; ctx.font = `900 64px ${FONT}`;
  ctx.fillText('HAMMER & HOUSE', 640, 196);
  ctx.fillStyle = '#dceefc'; ctx.font = `600 21px ${FONT}`;
  ctx.fillText('Curling against Vera Frost, skip of the Azure rink.', 640, 232);
  ctx.font = `500 18px ${FONT}`; ctx.fillStyle = '#b9d6ee';
  const lines = [
    'Aim the broom with the mouse. Hold to set the weight,',
    'release to deliver. Hold again to sweep — sweeping',
    'carries the stone farther and holds its line.',
    'Closest stone scores; hammer throws last.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 282 + i * 27));
  // Two stones as a crest.
  drawCrestStone(ctx, 560, 428, TEAMS[0]);
  drawCrestStone(ctx, 720, 428, TEAMS[1]);
  ctx.fillStyle = '#8fb8d8'; ctx.font = `700 14px ${FONT}`;
  ctx.fillText('MATCH LENGTH', 640, 556);
  ctx.fillText('VERA PLAYS AT', 640, 622);
  if (state.record && (state.record.won || state.record.lost)) {
    ctx.fillStyle = '#b9d6ee'; ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`Your record vs Vera: ${state.record.won} won · ${state.record.lost} lost`, 640, 752);
  }
}
function drawCrestStone(ctx, x, y, team) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 8, 34, 26, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - 12, y - 14, 6, x, y, 34);
  g.addColorStop(0, '#aebfd0'); g.addColorStop(1, '#45596c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, x - 22, y - 10, 44, 20, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
}

function drawHelp(ctx, state) {
  overlayPanel(ctx, 'HOW TO PLAY');
  ctx.textAlign = 'left'; ctx.fillStyle = '#dceefc'; ctx.font = `500 19px ${FONT}`;
  const lines = [
    '🎯  Aim — move the mouse; the skip\'s broom is your line.',
    '      ← → nudge the aim.  A / D or the button flips the handle:',
    '      in-turn curls one way, out-turn the other.',
    '💪  Weight — hold mouse or SPACE to charge, release to deliver.',
    '      The white marker is the called shot\'s suggested weight.',
    '🧹  Sweep — while your stone runs, hold mouse / SPACE to sweep.',
    '      Sweeping carries it farther and straightens the curl.',
    '🥌  Calls — 1 Draw · 2 Guard · 3 Freeze · 4 Takeout set the plan.',
    '🔨  Hammer — last stone of the end. Score and you lose it;',
    '      blank the end (nobody counts) and you keep it.',
    '🏠  Scoring — only the closest team counts, one point for each',
    '      stone nearer the button than the other team\'s best.',
    '🚧  Rules — stones short of the hog line or out the sides are',
    '      removed. Early guards in the free guard zone are protected:',
    '      knock one out in the first five stones and yours comes off.',
    '⌨️  T guide · P pause · M sound · H help. Touch works too.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 330, 196 + i * 28));
}
function drawPaused(ctx) {
  overlayPanel(ctx, 'PAUSED');
  ctx.textAlign = 'center'; ctx.fillStyle = '#dceefc'; ctx.font = `500 20px ${FONT}`;
  ctx.fillText('The ice waits. Vera is polishing her broom.', 640, 330);
}
function drawResult(ctx, state) {
  const m = state.match;
  const youWon = m.winner === 0;
  overlayPanel(ctx, youWon ? '🏆  CRIMSON TAKES THE MATCH' : 'AZURE TAKES THE MATCH');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 72px ${FONT}`;
  ctx.fillText(`${m.score[0]} – ${m.score[1]}`, 640, 330);
  ctx.fillStyle = '#b9d6ee'; ctx.font = `600 21px ${FONT}`;
  ctx.fillText(youWon
    ? 'Vera shakes your hand. "Well swept. Same time next week?"'
    : 'Vera nods at the house. "The hammer tells, in the end."', 640, 380);
  const ends = m.endScores.map((s, i) => `E${i + 1} ${s[0]}–${s[1]}`).join('   ');
  ctx.font = `600 17px ${FONT}`; ctx.fillStyle = '#8fb8d8';
  ctx.fillText(ends, 640, 430);
  if (state.record) {
    ctx.fillText(`Record vs Vera: ${state.record.won} won · ${state.record.lost} lost`, 640, 470);
  }
}
function overlayPanel(ctx, title) {
  ctx.fillStyle = 'rgba(5,12,24,0.62)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 260, 110, 760, 620, 'rgba(9,22,40,0.97)');
  ctx.strokeStyle = '#9fc6e8'; ctx.lineWidth = 2.5;
  roundRect(ctx, 260, 110, 760, 620, 18); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23e'; ctx.font = `900 38px ${FONT}`;
  ctx.fillText(title, 640, 168);
}
function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(159,198,232,0.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}
