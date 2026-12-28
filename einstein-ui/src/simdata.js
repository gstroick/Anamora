// Simulated shift: synthetic clients and vehicles, straight-line movement (not roads).
import { metres } from './tracking.js';
export const DEPOT = { id: 'depot', name: 'Depot', address: '7500 Golden Triangle Dr, Eden Prairie', lat: 44.86736, lng: -93.40692 };
const C = (id, name, address, lat, lng) => ({ id, name, address, lat, lng });
export const START = 8 * 3600, PING = 15;
const SPEED = 40000 / 3600; // metres per second

export const VEHICLES = [
  { id: 'aster', name: 'Team Aster', kind: 'field', color: '#7b2fbf', note: 'Ordinary shift', visit: 60, legs: [
    { to: C('c1', 'Chen', '4120 France Ave S', 44.92835, -93.32916) }, { to: C('c2', 'Haugen', '905 W 50th St', 44.91226, -93.29094) }, { to: C('c3', 'Moreno', '8950 Penn Ave S', 44.84141, -93.30894) }] },
  { id: 'birch', name: 'Team Birch', kind: 'field', color: '#2e8b6f', note: 'Traffic light near a client, then a 6-minute fuel stop', visit: 60, legs: [
    { to: C('c4', 'Berg', '640 Grand Ave', 44.93984, -93.12751), pause: { left: 110, secs: 90 } }, { to: C('c5', 'Park', '1730 Randolph Ave', 44.92696, -93.17507), pause: { at: 0.5, secs: 360 } }] },
  { id: 'cedar', name: 'Team Cedar', kind: 'field', color: '#c0762b', note: 'Parks 400 m from the second client', visit: 60, legs: [
    { to: C('c6', 'Abdi', '2900 Cedar Lake Rd', 44.95819, -93.32686) }, { to: C('c7', 'Larson', '3500 Plymouth Blvd', 45.02222, -93.47733), far: 400 }] },
  { id: 'alma', name: 'Aftercare 1', kind: 'aftercare', color: '#2f6fb0', note: 'Short visits; re-parks during the first', visit: 10, legs: [
    { to: C('c8', 'Olson', '7009 York Ave S', 44.87615, -93.32102), repark: true }, { to: C('c9', 'Nguyen', '6300 Walker St', 44.93899, -93.35943) }, { to: C('c10', 'Schmidt', '11000 Minnetonka Blvd', 44.94506, -93.41863) }] },
  { id: 'aft2', name: 'Aftercare 2', kind: 'aftercare', color: '#b0366f', note: 'Loses signal for 12 minutes', visit: 10, legs: [
    { to: C('c11', 'Ibrahim', '15000 Pennock Ln', 44.73195, -93.22291), loss: { at: 0.3, secs: 720 } }, { to: C('c12', 'Walsh', '5801 Brooklyn Blvd', 45.06032, -93.32494) }] },
];
export const stopsOf = (v) => [...v.legs.map((l) => l.to), DEPOT];

const lerp = (a, b, f) => ({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f });
/** Positions with GPS drift, plus the true arrival and departure times for comparison. */
export function track(v, index = 0) {
  let seed = 97 + index * 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pings = [], truth = []; let t = START, pos = DEPOT, loss = null;
  const emit = (p) => {
    const at = loss && t >= loss.from && t < loss.to ? loss.to : t; // buffered during signal loss, keeps GPS time
    pings.push({ t, at, lat: p.lat + (rnd() - 0.5) * 0.00012, lng: p.lng + (rnd() - 0.5) * 0.00016 }); t += PING;
  };
  const park = (p, secs) => { const end = t + secs; while (t < end) emit(p); };
  const drive = (from, to, leg = {}) => {
    const total = metres(from, to); let done = 0, paused = false;
    if (leg.loss) { const from0 = t + (total / SPEED) * leg.loss.at; loss = { from: from0, to: from0 + leg.loss.secs }; }
    const P = leg.pause, pauseAt = P ? (P.left ? Math.max(0, total - P.left) : total * P.at) : null;
    while (done < total) {
      if (P && !paused && done + SPEED * PING >= pauseAt) { done = pauseAt; paused = true; park(lerp(from, to, done / total), P.secs); continue; }
      done = Math.min(total, done + SPEED * PING); emit(lerp(from, to, done / total));
    }
  };
  park(DEPOT, 300 + index * 120);
  for (const leg of [...v.legs, { to: DEPOT }]) {
    const spot = leg.far ? { lat: leg.to.lat + leg.far / 111320, lng: leg.to.lng } : leg.to;
    truth.push({ type: 'departed', stop: leg.to.id, t }); drive(pos, spot, leg);
    truth.push({ type: 'arrived', stop: leg.to.id, t }); pos = spot;
    if (leg.to.id === 'depot') { park(pos, 600); break; }
    if (leg.repark) { park(pos, 180); const moved = { lat: pos.lat + 0.0005, lng: pos.lng }; drive(pos, moved); pos = moved; park(pos, v.visit * 60 - 180); } else park(pos, v.visit * 60);
  }
  return { pings, truth, loss };
}
