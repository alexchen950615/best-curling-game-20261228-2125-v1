// Sweeping: two sweepers work the ice in front of the running stone. Holding
// the button (or space) builds intensity; wiggling the mouse adds a little.
// Hard sweeping cuts friction and straightens curl — and leaves a visible
// polished brush trail with ice spray, the way a real sheet shines behind
// the brushes.

export function makeSweepState() {
  return {
    intensity: 0,        // 0..1, fed into the physics each step
    held: false,         // player is holding sweep right now
    aiSweeping: false,   // Vera's sweepers are on her stone
    phase: 0,            // brush stroke animation clock
    trail: [],           // polished-ice brush trail points {x, y, life, width}
    spray: [],           // ice crystals kicked up by the brushes
    callout: '', calloutUntil: 0,
  };
}

export function updateSweeping(sweep, dt, stone, rng) {
  const active = (sweep.held || sweep.aiSweeping) && stone && stone.moving;
  const target = active ? 1 : 0;
  const rate = active ? 2.6 : 1.7; // intensity builds fast, fades slower
  sweep.intensity += Math.sign(target - sweep.intensity) *
    Math.min(Math.abs(target - sweep.intensity), rate * dt);
  if (sweep.intensity > 0.04) sweep.phase += dt * (7 + sweep.intensity * 9);

  if (active && sweep.intensity > 0.25 && stone) {
    // Lay down the polished trail just ahead of the stone, brush-width wide.
    sweep.trail.push({ x: stone.x + 0.42, y: stone.y, life: 1,
                       width: 0.34 + sweep.intensity * 0.3 });
    if (sweep.trail.length > 220) sweep.trail.shift();
    for (let i = 0; i < 3; i++) {
      sweep.spray.push({
        x: stone.x + 0.45 + rng.range(-0.1, 0.25),
        y: stone.y + rng.range(-0.35, 0.35),
        vx: rng.range(-0.6, 0.9), vy: rng.range(-1.1, 1.1),
        life: rng.range(0.25, 0.6),
      });
    }
  }
  for (const p of sweep.trail) p.life -= dt * 0.10;
  sweep.trail = sweep.trail.filter(p => p.life > 0);
  for (const p of sweep.spray) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  sweep.spray = sweep.spray.filter(p => p.life > 0);
  return sweep.intensity;
}

export function sweepCallout(sweep, text, now) {
  sweep.callout = text; sweep.calloutUntil = now + 1.6;
}

// Where the two sweepers stand: either side of the stone's path, brushes
// crossing in front. Returns world positions + brush angle for the renderer.
export function sweeperPoses(stone, sweep) {
  if (!stone) return [];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const px = -uy, py = ux; // perpendicular
  const stroke = Math.sin(sweep.phase) * 0.16 * (0.4 + sweep.intensity);
  const poses = [];
  for (const side of [-1, 1]) {
    const ahead = 0.62, out = 0.42 * side;
    const x = stone.x + ux * ahead + px * out;
    const y = stone.y + uy * ahead + py * out;
    const brushX = stone.x + ux * (0.48 + stroke) + px * out * 0.25;
    const brushY = stone.y + uy * (0.48 + stroke) + py * out * 0.25;
    poses.push({ x, y, brushX, brushY, side, lean: Math.atan2(uy, ux) });
  }
  return poses;
}

// The skip stands in the house holding the broom where she wants the stone.
export function skipPose(broomX, broomY) {
  return { x: broomX + 0.55, y: broomY + (broomY >= 0 ? 0.75 : -0.75), broomX, broomY };
}
