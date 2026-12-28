// Arrival and departure detection from vehicle GPS positions. Pure logic, no DOM. Times are seconds.
export const DEFAULTS = { radius: 150, dwell: 120 };
const STILL = 30;          // metres of GPS drift still treated as stationary
const RESETTLE = 60;       // stationary this long after a short move = re-parked
const AWAY_ALERT = 8 * 60; // stationary this long away from the next stop = alert Operations
export const REVEAL = 500; // client sees the vehicle only beyond this distance from the previous stop

export function metres(a, b) {
  const k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos(((a.lat + b.lat) / 2) * k), y = (b.lat - a.lat) * k;
  return Math.hypot(x, y) * 6371000;
}

/** stops: the scheduled order, ending with the depot. The vehicle starts parked at the depot. */
export function createTracker(depot, stops, { radius = DEFAULTS.radius, dwell = DEFAULTS.dwell } = {}) {
  const s = { phase: 'parked', next: 0, last: null, anchor: null, move: null, still: null, prev: depot, revealed: false, alert: null, events: [] };
  const log = (type, stop, t, manual = false) => s.events.push({ type, stop, t, manual });
  function arrive(t, at, manual) {
    log('arrived', stops[s.next].id, t, manual);
    Object.assign(s, { phase: 'parked', anchor: at, move: null, still: null, prev: stops[s.next], revealed: false, alert: null });
    s.next += 1;
  }
  function feed(p) {
    s.last = p; s.anchor ||= p;
    if (s.phase === 'parked') {
      if (s.next >= stops.length) return;
      const d = metres(p, s.anchor);
      if (d <= STILL) { s.move = null; return; }
      if (!s.move) { s.move = p; s.still = p; }
      if (d > radius) { log('departed', stops[s.next].id, s.move.t); Object.assign(s, { phase: 'driving', anchor: p, move: null }); }
      else if (metres(p, s.still) > STILL) s.still = p;
      else if (p.t - s.still.t >= RESETTLE) Object.assign(s, { anchor: s.still, move: null });
      return;
    }
    if (!s.revealed && metres(p, s.prev) > REVEAL) s.revealed = true;
    if (metres(p, s.anchor) > STILL) { s.anchor = { ...p, n: 1 }; s.alert = null; return; }
    const a = s.anchor; a.n = (a.n || 1) + 1; a.lat += (p.lat - a.lat) / a.n; a.lng += (p.lng - a.lng) / a.n; // average out GPS drift
    const parked = p.t - s.anchor.t, near = metres(s.anchor, stops[s.next]) <= radius;
    if (near && parked >= dwell) arrive(s.anchor.t, s.anchor, false);
    else if (!near && parked >= AWAY_ALERT) s.alert = 'Stopped away from the next stop';
  }
  /** Operations correction: record the current parked position as the arrival. */
  const correct = () => { if (s.phase === 'driving' && s.alert) arrive(s.anchor.t, s.anchor, true); };
  return { state: s, feed, correct };
}
