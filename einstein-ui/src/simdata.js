// Simulated shift: synthetic clients and vehicles driving street routes (see routes.js).
import { metres } from './tracking.js';
import ROUTES from './routes.js';
export const DEPOT = { id: 'depot', name: 'Depot', address: '7500 Golden Triangle Dr, Eden Prairie', lat: 44.86736, lng: -93.40692 };
// Client positions are snapped to the nearest street so vehicles stop on the road.
const C = (id, name, address) => ({ id, name, address, lat: ROUTES.stops[id][0], lng: ROUTES.stops[id][1] });
export const START = 8 * 3600, PING = 15;
const SPEED = 40000 / 3600; // metres per second

export const VEHICLES = [
  { id: 'aster', name: 'Team Aster', kind: 'field', color: '#7b2fbf', note: 'Ordinary shift', visit: 60, legs: [
    { to: C('c1', 'Chen', '101 Sample St') }, { to: C('c2', 'Haugen', '102 Sample St') }, { to: C('c3', 'Moreno', '103 Sample St') }] },
  { id: 'birch', name: 'Team Birch', kind: 'field', color: '#2e8b6f', note: 'Traffic light near a client, then a 6-minute fuel stop', visit: 60, legs: [
    { to: C('c4', 'Berg', '104 Sample St'), pause: { left: 110, secs: 90 } }, { to: C('c5', 'Park', '105 Sample St'), pause: { at: 0.5, secs: 360 } }] },
  { id: 'cedar', name: 'Team Cedar', kind: 'field', color: '#c0762b', note: 'Parks 400 m from the second client', visit: 60, legs: [
    { to: C('c6', 'Abdi', '106 Sample St') }, { to: C('c7', 'Larson', '107 Sample St'), far: 400 }] },
  { id: 'alma', name: 'Aftercare 1', kind: 'aftercare', color: '#2f6fb0', note: 'Short visits; re-parks during the first', visit: 10, legs: [
    { to: C('c8', 'Olson', '108 Sample St'), repark: true }, { to: C('c9', 'Nguyen', '109 Sample St') }, { to: C('c10', 'Schmidt', '110 Sample St') }] },
  { id: 'aft2', name: 'Aftercare 2', kind: 'aftercare', color: '#b0366f', note: 'Loses signal for 12 minutes', visit: 10, legs: [
    { to: C('c11', 'Ibrahim', '111 Sample St'), loss: { at: 0.3, secs: 720 } }, { to: C('c12', 'Walsh', '112 Sample St') }] },
];
export const stopsOf = (v) => [...v.legs.map((l) => l.to), DEPOT];

const lerp = (a, b, f) => ({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f });
const unpack = (d) => { const out = []; let y = 0, x = 0; for (let i = 0; i < d.length; i += 2) { y += d[i]; x += d[i + 1]; out.push({ lat: y / 1e5, lng: x / 1e5 }); } return out; };
const lengthOf = (line) => line.reduce((n, p, i) => (i ? n + metres(line[i - 1], p) : 0), 0);
/** Splits a street line at a distance along it. Both halves include the split point. */
function splitAt(line, at) {
  let done = 0;
  for (let i = 1; i < line.length; i++) {
    const d = metres(line[i - 1], line[i]);
    if (done + d >= at) { const p = lerp(line[i - 1], line[i], d ? (at - done) / d : 0); return [[...line.slice(0, i), p], [p, ...line.slice(i)]]; }
    done += d;
  }
  return [line, [line.at(-1)]];
}
/** The part of a route before it first comes within `far` metres (straight line) of the stop, and the rest. */
function stopShort(line, stop, far) {
  const total = lengthOf(line);
  for (let at = 0; at < total; at += 10) { const [head, tail] = splitAt(line, at); if (metres(head.at(-1), stop) <= far) return [head, tail]; }
  return [line, [line.at(-1)]];
}

/** Positions with GPS drift, the true arrival and departure times, and the exact path for drawing. */
export function track(v, index = 0) {
  let seed = 97 + index * 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pings = [], truth = [], path = []; let t = START, loss = null, leg_ = 0;
  const key = (p, at) => path.push({ t: at, lat: p.lat, lng: p.lng, leg: leg_ });
  const emit = (p) => {
    const at = loss && t >= loss.from && t < loss.to ? loss.to : t; // buffered during signal loss, keeps GPS time
    pings.push({ t, at, lat: p.lat + (rnd() - 0.5) * 0.00012, lng: p.lng + (rnd() - 0.5) * 0.00016 }); t += PING;
  };
  const park = (p, secs) => { key(p, t); const end = t + secs; while (t < end) emit(p); key(p, t); };
  const drive = (line, leg = {}) => {
    const total = lengthOf(line); let done = 0, paused = false, seg = 1, before = 0;
    if (leg.loss) { const from0 = t + (total / SPEED) * leg.loss.at; loss = { from: from0, to: from0 + leg.loss.secs }; }
    const P = leg.pause, pauseAt = P ? (P.left ? Math.max(0, total - P.left) : total * P.at) : null;
    key(line[0], t);
    // Moves to `to` metres along the line, recording every bend on the way, then reports a GPS position.
    const move = (to) => {
      const t0 = t, from = done;
      while (seg < line.length - 1 && before + metres(line[seg - 1], line[seg]) <= to) {
        before += metres(line[seg - 1], line[seg]);
        if (before > from) key(line[seg], t0 + ((before - from) / (to - from)) * PING);
        seg++;
      }
      const d = metres(line[seg - 1], line[seg]), here = lerp(line[seg - 1], line[seg], d ? Math.min(1, (to - before) / d) : 0);
      done = to; key(here, t0 + PING); emit(here);
    };
    while (done < total) {
      if (P && !paused && done + SPEED * PING >= pauseAt) { paused = true; if (pauseAt > done) move(pauseAt); park(splitAt(line, pauseAt)[0].at(-1), P.secs); continue; }
      move(Math.min(total, done + SPEED * PING));
    }
  };
  const routes = ROUTES.routes[v.id].map(unpack);
  let pos = DEPOT, lead = [];
  park(DEPOT, 300 + index * 120);
  [...v.legs, { to: DEPOT }].forEach((leg, i) => {
    let line = [pos, ...lead, ...routes[i]], rest = [];
    if (leg.far) [line, rest] = stopShort(line, leg.to, leg.far);
    leg_ = i;
    truth.push({ type: 'departed', stop: leg.to.id, t }); drive(line, leg);
    truth.push({ type: 'arrived', stop: leg.to.id, t }); pos = line.at(-1);
    lead = leg.far ? rest.slice(1) : []; // after stopping short, the next route starts by driving past the client
    if (leg.to.id === 'depot') { park(pos, 600); return; }
    if (leg.repark) { park(pos, 180); const moved = { lat: pos.lat + 0.0005, lng: pos.lng }; drive([pos, moved]); lead = [pos]; pos = moved; park(pos, v.visit * 60 - 180); } else park(pos, v.visit * 60);
  });
  return { pings, truth, loss, path };
}

/** Where the vehicle is on its path at a time: position, compass heading and metres left on this leg. */
export function positionAt(path, now) {
  let lo = 0, hi = path.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (path[mid].t <= now) lo = mid; else hi = mid - 1; }
  const a = path[lo], b = path[lo + 1] || a, f = b.t > a.t ? Math.min(1, Math.max(0, (now - a.t) / (b.t - a.t))) : 0, p = lerp(a, b, f);
  let heading = 0;
  for (let i = lo; i >= 0; i--) { const from = path[i], to = path[i + 1]; if (to && metres(from, to) > 1) { heading = (Math.atan2((to.lng - from.lng) * Math.cos((from.lat * Math.PI) / 180), to.lat - from.lat) * 180) / Math.PI; break; } }
  let left = b.leg === a.leg ? metres(p, b) : 0;
  for (let i = lo + 2; i < path.length && path[i].leg === a.leg; i++) left += metres(path[i - 1], path[i]);
  return { lat: p.lat, lng: p.lng, heading, left };
}
