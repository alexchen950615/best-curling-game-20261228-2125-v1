// Match rules: ends, hammer, scoring, the free-guard zone and extra ends.
// Pure functions over a match object so the self-test can drive them headless.

import { SHEET, STONE, distanceToButton, inHouse, inFreeGuardZone } from './config.js';

export function makeMatch(totalEnds, firstHammer) {
  return {
    totalEnds, end: 1, hammer: firstHammer,
    score: [0, 0], endScores: [], // per end: [crimson, azure]
    stonesThrown: [0, 0], shotNumber: 0, // stones delivered this end, both teams
    extraEnd: false, finished: false, winner: -1,
  };
}

// The team without hammer throws first; then they alternate, hammer last.
export function teamToThrow(match) {
  const first = 1 - match.hammer;
  return match.shotNumber % 2 === 0 ? first : match.hammer;
}
export function stonesLeftInEnd(match, team) { return 8 - match.stonesThrown[team]; }
export function endComplete(match) { return match.shotNumber >= 16; }

// Who is counting right now, and how many: the shot stone's team scores one
// for every stone closer to the button than the other team's best.
export function countShot(stones) {
  const live = stones.filter(s => !s.removed && s.delivered && inHouse(s.x, s.y))
    .map(s => ({ stone: s, dist: distanceToButton(s.x, s.y) }))
    .sort((a, b) => a.dist - b.dist);
  if (live.length === 0) return { team: -1, count: 0, counting: [] };
  const team = live[0].stone.team;
  const counting = [];
  for (const entry of live) {
    if (entry.stone.team !== team) break;
    counting.push(entry.stone);
  }
  return { team, count: counting.length, counting };
}

// Free-guard-zone check: among the first five stones of an end, an opponent
// guard sitting in the zone may not be removed from play. If it was, the
// delivered stone is taken off and every moved stone is restored.
export function guardZoneViolation(before, stones, deliveredStone, shotNumber) {
  if (shotNumber > SHEET.guardZoneStones) return null;
  for (const snap of before) {
    if (snap.team === deliveredStone.team || snap.removed) continue;
    if (!inFreeGuardZone(snap.x, snap.y)) continue;
    const now = stones.find(s => s.id === snap.id);
    if (now && now.removed) return snap;
  }
  return null;
}
export function snapshotStones(stones) {
  return stones.filter(s => s.delivered).map(s => ({
    id: s.id, team: s.team, x: s.x, y: s.y, removed: s.removed,
  }));
}
export function restoreStones(stones, before, deliveredStone) {
  for (const snap of before) {
    const s = stones.find(st => st.id === snap.id);
    if (s) { s.x = snap.x; s.y = snap.y; s.removed = snap.removed; s.vx = 0; s.vy = 0; s.moving = false; }
  }
  deliveredStone.removed = true; deliveredStone.moving = false;
}

// Close an end: award the count, hand the hammer to the team that did not
// score (a blank end keeps it), and decide whether the match is done.
export function finishEnd(match, stones) {
  const shot = countShot(stones);
  const gained = [0, 0];
  if (shot.team >= 0) gained[shot.team] = shot.count;
  match.score[0] += gained[0]; match.score[1] += gained[1];
  match.endScores.push(gained);
  const blank = shot.team < 0;
  if (!blank) match.hammer = 1 - shot.team;
  const result = { ...shot, gained, blank, hammerNext: match.hammer };
  const endsPlayed = match.endScores.length;
  if (endsPlayed >= match.totalEnds) {
    if (match.score[0] === match.score[1]) {
      match.extraEnd = true; match.totalEnds += 1; // tied: one more end
    } else {
      match.finished = true;
      match.winner = match.score[0] > match.score[1] ? 0 : 1;
    }
  }
  match.end += 1; match.shotNumber = 0; match.stonesThrown = [0, 0];
  return result;
}

export function hammerLabel(match, teamNames) {
  return `${teamNames[match.hammer]} has hammer`;
}
export function scoreLine(match) {
  return `${match.score[0]} – ${match.score[1]}`;
}
// A stone is "shot stone" if it is the closest counting stone.
export function isShotStone(stones, stone) {
  const shot = countShot(stones);
  return shot.counting.length > 0 && shot.counting[0].id === stone.id;
}
export { STONE };
