// Stone physics: sliding, curling, sweeping and stone-on-stone collisions.
// A stone is a plain object; the match layer owns the list, this file moves it.

import { SHEET, STONE, powerToSpeed } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y,
    vx: 0, vy: 0, spin: 0, angle: 0, // angle = handle rotation, for looks
    moving: false, delivered: false, touched: false, removed: false,
    trail: [], // recent positions, drawn as the brush/ice trail
  };
}

export function deliverStone(stone, aimAngle, power, spin) {
  const speed = powerToSpeed(power);
  stone.x = SHEET.releaseX; stone.y = 0;
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = spin;               // +1 curls toward +y, -1 toward -y
  stone.moving = true; stone.delivered = true; stone.touched = false;
  stone.trail.length = 0;
  return stone;
}

export function stoneSpeed(stone) { return Math.hypot(stone.vx, stone.vy); }
export function anyStoneMoving(stones) { return stones.some(s => s.moving && !s.removed); }

// One physics step. `sweep` is 0..1: how hard the sweepers are working on the
// delivered stone right now. Returns collision events for sound and sparks.
export function stepStones(stones, dt, sweep, deliveredId) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) if (s.moving && !s.removed) slideStone(s, h, s.id === deliveredId ? sweep : 0);
    collideStones(stones, events);
  }
  for (const s of stones) {
    if (s.moving && !s.removed) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }
  return events;
}

function slideStone(s, h, sweep) {
  const speed = stoneSpeed(s);
  if (speed <= STONE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  // Curl grows as the stone slows: the famous late bend.
  const late = 0.30 + 0.85 * Math.max(0, 1 - speed / 6.5);
  const curlAccel = s.spin * STONE.curl * late * (1 - sweep * (1 - STONE.sweptCurl));
  // Perpendicular to travel, sign set by the handle rotation.
  s.vx += -uy * curlAccel * h;
  s.vy += ux * curlAccel * h;
  const friction = STONE.friction + (STONE.sweptFriction - STONE.friction) * sweep;
  const newSpeed = Math.max(0, speed - friction * h);
  const scale = speed > 0 ? newSpeed / speed : 0;
  s.vx *= scale; s.vy *= scale;
  s.x += s.vx * h; s.y += s.vy * h;
  s.angle += s.spin * h * (0.55 + 2.2 / (1 + speed));
  s.spin *= Math.exp(-h * 0.05); // rotation barely decays on pebbled ice
  if (newSpeed <= STONE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
}

function collideStones(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i]; if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j]; if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const minDist = STONE.radius * 2;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist, ny = dy / dist;
      // Separate the overlap so stones never sit inside each other.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue; // already parting
      const impulse = -(1 + STONE.restitution) * relNormal / 2; // equal masses
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A whisper of tangential drag and spin transfer, so hits look alive.
      const tx = -ny, ty = nx;
      const relTangent = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      a.vx += relTangent * 0.03 * tx; a.vy += relTangent * 0.03 * ty;
      b.vx -= relTangent * 0.03 * tx; b.vy -= relTangent * 0.03 * ty;
      b.spin += a.spin * 0.18; a.spin *= 0.82;
      a.moving = stoneSpeed(a) > STONE.stopSpeed;
      b.moving = stoneSpeed(b) > STONE.stopSpeed;
      a.touched = true; b.touched = true;
      events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
                    strength: Math.min(1, Math.abs(relNormal) / 5) });
    }
  }
}

// Stones that have left play once everything stops: past the side lines, fully
// past the back line, or short of / knocked back across the far hog line.
export function collectOutOfPlay(stones) {
  const out = [];
  for (const s of stones) {
    if (s.removed || !s.delivered) continue;
    const reason =
      Math.abs(s.y) > SHEET.halfWidth ? 'side line' :
      s.x - STONE.radius > SHEET.backLineX ? 'through the house' :
      s.x + STONE.radius < SHEET.farHogX ? 'hog line' : null;
    if (reason) { s.removed = true; s.moving = false; out.push({ stone: s, reason }); }
  }
  return out;
}

// Simulate a delivery on a cloned sheet for the dotted aim guide. Stops the
// dots at first contact so the guide never promises more than it knows.
export function previewPath(stones, aimAngle, power, spin) {
  const ghost = makeStone(-1, SHEET.releaseX, 0);
  deliverStone(ghost, aimAngle, power, spin);
  const blockers = stones.filter(s => !s.removed && s.delivered)
    .map(s => ({ x: s.x, y: s.y }));
  const points = [];
  let contact = null;
  for (let t = 0; t < 14 && ghost.moving; t += 1 / 60) {
    slideStone(ghost, 1 / 60, 0);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x,
                                         ghost.y - points[points.length - 1].y) > 0.55) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    for (const b of blockers) {
      if (Math.hypot(ghost.x - b.x, ghost.y - b.y) < STONE.radius * 2) {
        contact = { x: b.x, y: b.y };
        break;
      }
    }
    if (contact) break;
    if (Math.abs(ghost.y) > SHEET.halfWidth + 0.4 || ghost.x > SHEET.length) break;
  }
  return { points, contact, rest: { x: ghost.x, y: ghost.y } };
}
