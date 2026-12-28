// Vera Frost, the Azure skip: reads the house, calls a shot, throws it with
// human wobble. Shot choice follows the real logic of an end: take out their
// shot stone, guard your own, draw when the house is empty or yours to lose.

import { SHEET, STONE, drawPowerForDistance, distanceToButton, inHouse } from './config.js';
import { countShot, stonesLeftInEnd } from './match-scoring.js';

function aimAt(fromX, fromY, toX, toY) { return Math.atan2(toY - fromY, toX - fromX); }

// Curl bends the stone sideways by roughly this much on a full draw, so the
// skip aims off by that much on the other side — the broom is never on the pin.
export function expectedCurl(power, spin) {
  // Measured on this ice: ~0.66 m of bend at draw weight, far less on a
  // heavy takeout that never slows enough to grab.
  const travel = Math.min(1, power / 0.55);
  const heavy = Math.exp(-Math.max(0, power - 0.5) * 2.4);
  return spin * 0.85 * travel * heavy;
}

export function planAiShot(match, stones, difficulty, rng) {
  const team = 1, foe = 0;
  const shot = countShot(stones);
  const live = stones.filter(s => !s.removed && s.delivered);
  const foeStones = live.filter(s => s.team === foe && inHouse(s.x, s.y))
    .sort((a, b) => distanceToButton(a.x, a.y) - distanceToButton(b.x, b.y));
  const myStones = live.filter(s => s.team === team && inHouse(s.x, s.y))
    .sort((a, b) => distanceToButton(a.x, a.y) - distanceToButton(b.x, b.y));
  const guards = live.filter(s => s.team === team && s.x > SHEET.farHogX && s.x < SHEET.teeX && !inHouse(s.x, s.y));
  const lastStone = stonesLeftInEnd(match, team) === 1;
  const haveHammer = match.hammer === team;
  const smart = rng.next() < difficulty.plan;

  let call = 'draw', targetX = SHEET.buttonX, targetY = 0, power = 0.52, spin = rng.pick([-1, 1]);

  if (smart && shot.team === foe && foeStones.length > 0) {
    // Their shot stone must go — unless it is buried behind a guard, then draw.
    const victim = foeStones[0];
    const buried = live.some(s => s.team === foe && s.x < victim.x - 0.5 &&
      Math.abs(s.y - victim.y) < 0.45 && s.x > SHEET.farHogX);
    if (!buried && (!lastStone || !haveHammer || shot.count >= 2)) {
      call = 'takeout'; targetX = victim.x; targetY = victim.y;
      power = 0.74 + Math.min(0.12, distanceToButton(victim.x, victim.y) * 0.03);
      spin = victim.y >= 0 ? -1 : 1;
    } else {
      call = 'draw'; targetX = SHEET.buttonX - 0.25; targetY = victim.y > 0 ? -0.55 : 0.55;
      power = drawPowerForDistance(Math.hypot(targetX - SHEET.releaseX, targetY));
    }
  } else if (smart && shot.team === team && myStones.length > 0 && !lastStone) {
    if (guards.length === 0 && match.shotNumber >= 4) {
      call = 'guard';
      targetX = SHEET.teeX - 2.6; targetY = myStones[0].y * 0.85;
      power = drawPowerForDistance(Math.hypot(targetX - SHEET.releaseX, targetY));
      spin = targetY >= 0 ? 1 : -1;
    } else {
      call = 'draw'; // add another counter behind the guard
      targetX = SHEET.buttonX + 0.35; targetY = myStones[0].y > 0 ? -0.7 : 0.7;
      power = drawPowerForDistance(Math.hypot(targetX - SHEET.releaseX, targetY));
    }
  } else if (smart && shot.team < 0 && match.shotNumber < 4 && !haveHammer) {
    call = 'guard'; // no hammer: put one up and make them chase
    targetX = SHEET.teeX - 2.9; targetY = rng.range(-0.5, 0.5);
    power = drawPowerForDistance(Math.hypot(targetX - SHEET.releaseX, targetY));
  } else {
    call = 'draw';
    targetX = SHEET.buttonX + rng.range(-0.3, 0.45);
    targetY = rng.range(-0.65, 0.65);
    power = drawPowerForDistance(Math.hypot(targetX - SHEET.releaseX, targetY));
    spin = targetY >= 0 ? 1 : -1;
  }

  // Aim the broom wide of the pin to allow for curl, then add human error.
  const broomY = targetY - expectedCurl(power, spin) * 0.92;
  const angle = aimAt(SHEET.releaseX, 0, targetX, broomY) + rng.gauss(difficulty.angleError);
  const thrownPower = Math.max(0.15, Math.min(0.98, power + rng.gauss(difficulty.powerError)));
  return { call, angle, power: thrownPower, spin, targetX, targetY,
           line: callLine(call, match, shot) };
}

function callLine(call, match, shot) {
  if (call === 'takeout') return 'Vera calls the takeout — "Hit it and roll!"';
  if (call === 'guard') return 'Vera puts a guard up in front.';
  if (shot.team === 0) return 'Vera draws around the guard.';
  return 'Vera draws to the button.';
}

// The player-facing version of the same read, used by the shot-call buttons:
// where to put the broom and how much weight, for the call the player picked.
export function suggestPlayerShot(callId, stones) {
  const live = stones.filter(s => !s.removed && s.delivered);
  const foeBest = live.filter(s => s.team === 1 && inHouse(s.x, s.y))
    .sort((a, b) => distanceToButton(a.x, a.y) - distanceToButton(b.x, b.y))[0];
  const myBest = live.filter(s => s.team === 0 && inHouse(s.x, s.y))
    .sort((a, b) => distanceToButton(a.x, a.y) - distanceToButton(b.x, b.y))[0];
  switch (callId) {
    case 'guard': {
      const y = myBest ? myBest.y * 0.85 : 0.25;
      const x = SHEET.teeX - 2.7;
      return { targetX: x, targetY: y, power: drawPowerForDistance(Math.hypot(x - SHEET.releaseX, y)) };
    }
    case 'takeout': {
      const victim = foeBest || { x: SHEET.buttonX, y: 0 };
      return { targetX: victim.x, targetY: victim.y, power: 0.78 };
    }
    case 'freeze': {
      const anchor = foeBest || { x: SHEET.buttonX, y: 0 };
      const x = anchor.x - STONE.radius * 2 - 0.03;
      return { targetX: x, targetY: anchor.y,
               power: drawPowerForDistance(Math.hypot(x - SHEET.releaseX, anchor.y)) + 0.004 };
    }
    default: // draw
      return { targetX: SHEET.buttonX - 0.1, targetY: foeBest && foeBest.y > 0 ? -0.5 : 0.5,
               power: drawPowerForDistance(SHEET.buttonX - SHEET.releaseX) };
  }
}
