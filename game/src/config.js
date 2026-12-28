// Hammer & House — every number that defines the sheet, the stones and the match.
// World units are metres on a stylised sheet: x runs from the hack (left) to the
// far house (right), y runs across the sheet, 0 on the centre line.

export const SHEET = {
  length: 22,            // hack end to back boards
  halfWidth: 3.6,        // centre line to side line
  hackX: 1.0,            // delivery hack
  releaseX: 2.7,         // where the stone leaves the hand
  nearHogX: 4.6,         // near hog line (painted, for looks)
  farHogX: 14.6,         // far hog line: a stone must cross it to stay in play
  teeX: 19.0,            // tee line through the button
  buttonX: 19.0, buttonY: 0,
  backLineX: 20.9,       // stones fully past this are out
  houseRadius: 1.83,     // 12-foot ring
  eightFootRadius: 1.22,
  fourFootRadius: 0.61,
  buttonRadius: 0.17,
  guardZoneStones: 5,    // free-guard-zone protection for the first five stones
};

export const STONE = {
  radius: 0.22,          // a touch fat so stones read from above
  friction: 0.82,        // ice deceleration, m/s^2
  sweptFriction: 0.69,   // while the sweepers are working hard
  curl: 0.11,            // lateral acceleration from handle rotation
  sweptCurl: 0.42,       // sweeping straightens the line to this share
  restitution: 0.93,     // stone-on-stone bounce
  stopSpeed: 0.045,      // below this a stone is at rest
  minSpeed: 2.1,         // slowest delivery (power 0)
  maxSpeed: 8.7,         // fastest delivery (power 1), a peel
};

export const TEAMS = [
  { id: 0, name: 'CRIMSON', short: 'CRI', skip: 'You',        handle: '#d7263d', handleDark: '#8f1224', cloth: '#b91c2e' },
  { id: 1, name: 'AZURE',   short: 'AZU', skip: 'Vera Frost', handle: '#1d7fd1', handleDark: '#0f4d84', cloth: '#1668ad' },
];

export const DIFFICULTY = {
  club:  { label: 'Club night',  angleError: 0.011, powerError: 0.045, plan: 0.55 },
  league:{ label: 'League',      angleError: 0.006, powerError: 0.026, plan: 0.8 },
  worlds:{ label: 'Worlds final',angleError: 0.0028,powerError: 0.013, plan: 1.0 },
};

export const SHOT_CALLS = [
  { id: 'draw',    label: 'Draw',    key: '1', power: 0.47, blurb: 'Weight to the button' },
  { id: 'guard',   label: 'Guard',   key: '2', power: 0.39, blurb: 'Stop in front of the house' },
  { id: 'freeze',  label: 'Freeze',  key: '3', power: 0.48, blurb: 'Snuggle up to their stone' },
  { id: 'takeout', label: 'Takeout', key: '4', power: 0.78, blurb: 'Hit it and roll out' },
];

export const DEFAULT_SETTINGS = {
  ends: 8, difficulty: 'league', sound: true, guide: true, sweepKey: 'hold',
};

export function powerToSpeed(power) {
  return STONE.minSpeed + (STONE.maxSpeed - STONE.minSpeed) * Math.max(0, Math.min(1, power));
}
export function speedToPower(speed) {
  return (speed - STONE.minSpeed) / (STONE.maxSpeed - STONE.minSpeed);
}
// Weight that stops a stone after travelling `distance` on unswept ice.
export function drawPowerForDistance(distance) {
  return speedToPower(Math.sqrt(2 * STONE.friction * Math.max(0.1, distance)));
}
export function distanceToButton(x, y) {
  return Math.hypot(x - SHEET.buttonX, y - SHEET.buttonY);
}
export function inHouse(x, y) {
  return distanceToButton(x, y) - STONE.radius <= SHEET.houseRadius;
}
export function inFreeGuardZone(x, y) {
  return x > SHEET.farHogX && x < SHEET.teeX && !inHouse(x, y) && Math.abs(y) <= SHEET.halfWidth;
}
