// Drawing the rink from above: pebbled ice, painted house, granite stones with
// coloured handles, sweepers and their polished brush trail, the crowd around
// the boards, and the big house close-up inset that keeps the count readable.

import { SHEET, STONE, TEAMS } from './config.js';
import { sweeperPoses, skipPose } from './sweeping.js';

export const VIEW = {
  width: 1280, height: 800,
  sheetX: 36, sheetY: 178, scale: 40,           // main sheet, world -> screen
  panelX: 942, panelW: 302,                     // right-hand panel
  insetX: 1093, insetY: 322, insetR: 138, insetScale: 52, // house close-up
};
export function worldToScreen(x, y) {
  return { x: VIEW.sheetX + x * VIEW.scale, y: VIEW.sheetY + (y + SHEET.halfWidth) * VIEW.scale };
}
export function screenToWorld(px, py) {
  return { x: (px - VIEW.sheetX) / VIEW.scale, y: (py - VIEW.sheetY) / VIEW.scale - SHEET.halfWidth };
}
export function insetToScreen(x, y) {
  return { x: VIEW.insetX + (x - SHEET.buttonX) * VIEW.insetScale,
           y: VIEW.insetY + y * VIEW.insetScale };
}

let pebblePattern = null;
function makePebblePattern(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8f1f8'; g.fillRect(0, 0, 128, 128);
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 128, y = rnd() * 128, r = 0.6 + rnd() * 1.5;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,180,205,0.35)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 26; i++) { // skate scratches
    g.strokeStyle = 'rgba(170,200,225,0.30)'; g.lineWidth = 1;
    const x = rnd() * 128, y = rnd() * 128;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 36 - 18, y + rnd() * 8 - 4); g.stroke();
  }
  pebblePattern = ctx.createPattern(c, 'repeat');
  return pebblePattern;
}

export function drawArena(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#13243d'); grad.addColorStop(0.55, '#0d1a2e'); grad.addColorStop(1, '#081120');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, 94, 46, time, 7);
  // Advertising boards around the sheet, original rink sponsors.
  const boards = ['FROSTLINE ICE', 'HAMMER & HOUSE', 'PEBBLE & CO', 'NORTH SHEET RINK', 'GRANITE GOODS'];
  ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  boards.forEach((text, i) => {
    const x = 36 + i * 178;
    ctx.fillStyle = i % 2 ? '#f2f5f9' : '#173a5e';
    roundRect(ctx, x, 140, 168, 30, 5); ctx.fill();
    ctx.fillStyle = i % 2 ? '#173a5e' : '#cfe6f7';
    ctx.fillText(text, x + 84, 160);
  });
  ctx.fillStyle = 'rgba(207,230,247,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('NORTH SHEET RINK  ·  SHEET 3', 476, 492);
}

function drawCrowd(ctx, y0, height, time, seedBase) {
  let seed = seedBase * 7919;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const coats = ['#33506e', '#5e3a4a', '#3a5e4c', '#6e5a33', '#463a6e', '#7a4a3a', '#2e5e6e'];
  for (let row = 0; row < 4; row++) {
    for (let x = 14; x < VIEW.width - 8; x += 21) {
      const bob = Math.sin(time * 2.1 + x * 0.37 + row * 1.7) * 1.6;
      const y = y0 + 14 + row * (height / 4) + bob;
      ctx.fillStyle = coats[Math.floor(rnd() * coats.length)];
      ctx.beginPath(); ctx.arc(x + rnd() * 4, y + 6, 7.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = ['#e8c39a', '#c98d5e', '#8a5a3b', '#f2d5b8'][Math.floor(rnd() * 4)];
      ctx.beginPath(); ctx.arc(x + rnd() * 4, y, 4.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawSheet(ctx, state) {
  const { sheetX: x0, sheetY: y0, scale } = VIEW;
  const w = SHEET.length * scale, h = SHEET.halfWidth * 2 * scale;
  // Boards and shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x0 - 8, y0 - 4, w + 16, h + 18, 12); ctx.fill();
  ctx.fillStyle = '#dfe9f2'; roundRect(ctx, x0 - 6, y0 - 6, w + 12, h + 12, 10); ctx.fill();
  ctx.save();
  roundRect(ctx, x0, y0, w, h, 6); ctx.clip();
  ctx.fillStyle = pebblePattern || makePebblePattern(ctx);
  ctx.fillRect(x0, y0, w, h);
  const iceSheen = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
  iceSheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  iceSheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  iceSheen.addColorStop(1, 'rgba(120,170,215,0.16)');
  ctx.fillStyle = iceSheen; ctx.fillRect(x0, y0, w, h);

  drawHouseRings(ctx, worldToScreen(SHEET.buttonX, 0), scale);
  // Lines: centre, tee, hog lines (red), back line.
  line(ctx, worldToScreen(0, 0), worldToScreen(SHEET.length, 0), 'rgba(30,80,130,0.35)', 2);
  line(ctx, worldToScreen(SHEET.teeX, -SHEET.halfWidth), worldToScreen(SHEET.teeX, SHEET.halfWidth), 'rgba(30,80,130,0.5)', 2);
  for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
    line(ctx, worldToScreen(hx, -SHEET.halfWidth), worldToScreen(hx, SHEET.halfWidth), 'rgba(200,40,50,0.85)', 5);
  }
  line(ctx, worldToScreen(SHEET.backLineX, -SHEET.halfWidth), worldToScreen(SHEET.backLineX, SHEET.halfWidth), 'rgba(30,80,130,0.6)', 3);
  // Free-guard zone shading, so the rule is visible on the ice.
  const fgzA = worldToScreen(SHEET.farHogX, -SHEET.halfWidth);
  const fgzB = worldToScreen(SHEET.teeX, SHEET.halfWidth);
  ctx.fillStyle = 'rgba(240,180,60,0.07)';
  ctx.fillRect(fgzA.x, fgzA.y, fgzB.x - fgzA.x, fgzB.y - fgzA.y);
  ctx.fillStyle = 'rgba(140,95,20,0.75)';
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FREE GUARD ZONE', (fgzA.x + fgzB.x) / 2, fgzA.y + 16);
  ctx.fillStyle = 'rgba(180,40,50,0.9)';
  ctx.fillText('HOG LINE', worldToScreen(SHEET.farHogX, 0).x, fgzA.y + h - 8);
  // Hack: two rubber footholds at the delivery end.
  for (const side of [-1, 1]) {
    const p = worldToScreen(SHEET.hackX, side * 0.28);
    ctx.fillStyle = '#26313d'; roundRect(ctx, p.x - 16, p.y - 6, 32, 12, 4); ctx.fill();
    ctx.fillStyle = '#46586a'; roundRect(ctx, p.x - 16, p.y - 6, 32, 4, 2); ctx.fill();
  }
  drawBrushTrail(ctx, state);
  ctx.restore();
}

function drawHouseRings(ctx, centre, scale) {
  const rings = [
    [SHEET.houseRadius, '#1d5fa8'], [SHEET.eightFootRadius, '#f4f8fc'],
    [SHEET.fourFootRadius, '#c1272d'], [SHEET.buttonRadius, '#f4f8fc'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, r * scale, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,50,85,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(centre.x, centre.y, SHEET.houseRadius * scale, 0, Math.PI * 2); ctx.stroke();
}

// The polished path the brushes leave: bright streaks that fade slowly.
function drawBrushTrail(ctx, state) {
  const trail = state.sweep.trail;
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = worldToScreen(trail[i - 1].x, trail[i - 1].y);
    const b = worldToScreen(trail[i].x, trail[i].y);
    ctx.strokeStyle = `rgba(64,148,214,${0.42 * trail[i].life})`;
    ctx.lineWidth = trail[i].width * VIEW.scale;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.75 * trail[i].life})`;
    ctx.lineWidth = trail[i].width * VIEW.scale * 0.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

export function drawStones(ctx, state) {
  const counting = new Set(state.countingIds || []);
  const sorted = [...state.stones].filter(s => !s.removed && s.delivered)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    const p = worldToScreen(stone.x, stone.y);
    drawStone(ctx, p.x, p.y, STONE.radius * VIEW.scale, stone, counting.has(stone.id), state.time);
  }
  // Ice spray from the brushes.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const p of state.sweep.spray) {
    const s = worldToScreen(p.x, p.y);
    ctx.beginPath(); ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawStone(ctx, x, y, r, stone, counting, time) {
  const team = TEAMS[stone.team] || TEAMS[0];
  ctx.fillStyle = 'rgba(20,40,65,0.30)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.22, y + r * 0.34, r * 1.02, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  granite.addColorStop(0, '#9fb2c2'); granite.addColorStop(0.55, '#64798c'); granite.addColorStop(1, '#3d4f61');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Running band speckle.
  ctx.fillStyle = 'rgba(230,240,248,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = stone.angle + i * 0.9;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, Math.max(1, r * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(15,30,48,0.55)'; ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.beginPath(); ctx.arc(x, y, r * 0.97, 0, Math.PI * 2); ctx.stroke();
  // Handle: a coloured grip across the top, turning with the stone.
  ctx.save(); ctx.translate(x, y); ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.62, -r * 0.30, r * 1.24, r * 0.60, r * 0.3); ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.62, -r * 0.30, r * 1.24, r * 0.42, r * 0.3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (counting) {
    const pulse = 1 + Math.sin(time * 5) * 0.07;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r * 1.45 * pulse, 0, Math.PI * 2); ctx.stroke();
  }
}

// Little top-down curlers: body, head, brush. Sweepers lean into the stroke.
export function drawCurler(ctx, x, y, angle, cloth, brushTo) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1.4, 1.4);
  if (brushTo) brushTo = { x: x + (brushTo.x - x) / 1.4, y: y + (brushTo.y - y) / 1.4 };
  ctx.fillStyle = 'rgba(20,40,65,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  if (brushTo) {
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(brushTo.x - x, brushTo.y - y); ctx.stroke();
    ctx.save(); ctx.translate(brushTo.x - x, brushTo.y - y); ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = '#e8b23a'; roundRect(ctx, -13, -4, 26, 8, 3); ctx.fill();
    ctx.fillStyle = '#c98f1d'; roundRect(ctx, -13, 1, 26, 3, 2); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(angle);
  ctx.fillStyle = cloth;
  ctx.beginPath(); ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(-2, 0, 7, 5.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cloth;
  ctx.beginPath(); ctx.arc(7, 0, 5.6, 0, Math.PI * 2); ctx.fill(); // cap
  ctx.fillStyle = '#f2d5b8';
  ctx.beginPath(); ctx.arc(8.5, 0, 3.6, 0, Math.PI * 2); ctx.fill(); // face
  ctx.restore();
}

export function drawPlayers(ctx, state) {
  const stone = state.deliveredStone;
  // The skip in the house, broom down where the stone is wanted.
  if (state.phase === 'aim' || state.phase === 'charge' || state.phase === 'aiThink') {
    const pose = skipPose(state.aim.targetX, state.aim.targetY);
    const p = worldToScreen(pose.x, pose.y);
    const b = worldToScreen(pose.broomX, pose.broomY);
    const team = TEAMS[state.throwingTeam];
    drawCurler(ctx, p.x, p.y, Math.PI, team.cloth, b);
    // Broom target marker.
    ctx.strokeStyle = team.handle; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x - 14, b.y); ctx.lineTo(b.x - 5, b.y);
    ctx.moveTo(b.x + 5, b.y); ctx.lineTo(b.x + 14, b.y);
    ctx.stroke();
  }
  // Sweepers beside the running stone.
  if (stone && stone.moving && (state.phase === 'sliding')) {
    const team = TEAMS[stone.team];
    for (const pose of sweeperPoses(stone, state.sweep)) {
      const p = worldToScreen(pose.x, pose.y);
      const b = worldToScreen(pose.brushX, pose.brushY);
      drawCurler(ctx, p.x, p.y, pose.lean, team.cloth, b);
    }
  }
  // Thrower at the hack while aiming.
  if (state.phase === 'aim' || state.phase === 'charge') {
    const p = worldToScreen(SHEET.hackX + 0.15, 0.55);
    drawCurler(ctx, p.x, p.y, 0.25, TEAMS[state.throwingTeam].cloth, null);
    const ready = makeReadyStone(state);
    const sp = worldToScreen(ready.x, ready.y);
    drawStone(ctx, sp.x, sp.y, STONE.radius * VIEW.scale, ready, false, state.time);
  }
}
function makeReadyStone(state) {
  return { team: state.throwingTeam, x: SHEET.releaseX - 0.55, y: 0,
           angle: state.aim.spin * 0.7, delivered: true };
}

// Dotted trajectory guide from the hand, fading with distance, with a ring
// where the stone would come to rest (or first make contact).
export function drawAimGuide(ctx, preview, team) {
  if (!preview) return;
  preview.points.forEach((pt, i) => {
    const p = worldToScreen(pt.x, pt.y);
    const fade = 1 - i / Math.max(1, preview.points.length);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + fade * 0.55})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(232,90,20,${0.45 + fade * 0.55})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2); ctx.fill();
  });
  const end = preview.contact || preview.rest;
  const p = worldToScreen(end.x, end.y);
  ctx.strokeStyle = preview.contact ? '#ff7847' : TEAMS[team].handle;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, STONE.radius * VIEW.scale + 3, 0, Math.PI * 2); ctx.stroke();
}

// The house close-up: same stones, bigger, so the count is never in doubt.
export function drawHouseInset(ctx, state) {
  const { insetX: cx, insetY: cy, insetR: R, insetScale } = VIEW;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.arc(cx, cy + 5, R + 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = pebblePattern || makePebblePattern(ctx);
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  drawHouseRings(ctx, { x: cx, y: cy }, insetScale);
  line(ctx, { x: cx - R, y: cy }, { x: cx + R, y: cy }, 'rgba(30,80,130,0.35)', 2);
  line(ctx, { x: cx, y: cy - R }, { x: cx, y: cy + R }, 'rgba(30,80,130,0.35)', 2);
  const counting = new Set(state.countingIds || []);
  for (const stone of state.stones) {
    if (stone.removed || !stone.delivered) continue;
    if (Math.abs(stone.x - SHEET.buttonX) > 2.75 || Math.abs(stone.y) > 2.75) continue;
    const p = insetToScreen(stone.x, stone.y);
    drawStone(ctx, p.x, p.y, STONE.radius * insetScale, stone, counting.has(stone.id), state.time);
  }
  ctx.restore();
  ctx.strokeStyle = '#9fc6e8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#dceefc'; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', cx, cy - R - 12);
}

export function line(ctx, a, b, colour, width) {
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
