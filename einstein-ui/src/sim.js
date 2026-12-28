// Operations screen: GPS simulation of arrival and departure detection, Operations map and client link.
import { h, hhmm } from './util.js';
import { field, chip, btn, card, setWarning, empty } from './ui.js';
import { createTracker, metres, DEFAULTS } from './tracking.js';
import { VEHICLES, DEPOT, START, stopsOf, track } from './simdata.js';

const tracks = VEHICLES.map(track);
const END = Math.max(...tracks.map((r) => r.pings.at(-1).t));
const settings = { radius: DEFAULTS.radius, dwell: DEFAULTS.dwell };
let now = START, units, playing = false, speed = 120, filter = 'all', client = 'c1', eta = null, timer = null, paint = () => {};

function reset() {
  now = START; playing = false; eta = null;
  units = VEHICLES.map((v, i) => ({ v, ...tracks[i], stops: stopsOf(v), tracker: createTracker(DEPOT, stopsOf(v), settings), i: 0, seen: null }));
  advance(START);
}
function advance(to) {
  now = Math.min(to, END);
  for (const u of units) while (u.i < u.pings.length && u.pings[u.i].at <= now) { u.seen = u.pings[u.i].t; u.tracker.feed(u.pings[u.i++]); }
}
const clock = (t) => hhmm(new Date(2000, 0, 1, 0, 0, t));
const lost = (u) => u.i < u.pings.length && now - u.seen > 180;
const nameOf = (u, id) => u.stops.find((s) => s.id === id).name;
function status(u) {
  const s = u.tracker.state, t = u.stops[s.next];
  if (s.phase === 'driving') return s.alert ? [s.alert, 'bad'] : [`En route to ${t.name}`, 'info'];
  if (!t) return ['Returned to depot', 'good'];
  return [s.next ? `At ${u.stops[s.next - 1].name}` : 'At depot', ''];
}

// ---------- map ----------
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, a, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
function mapOf(list, stops, label) {
  const pts = [DEPOT, ...stops, ...list.map((u) => u.tracker.state.last || DEPOT)], k = Math.cos((45 * Math.PI) / 180);
  const all = label === 'ops' ? [DEPOT, ...VEHICLES.flatMap(stopsOf)] : pts;
  const xs = all.map((p) => p.lng * k), ys = all.map((p) => -p.lat);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 0.04) * 1.35;
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2, u = size / 100;
  const X = (p) => p.lng * k, Y = (p) => -p.lat;
  const text = (p, s, dy, bold) => { const t = S('text', { x: X(p) + 1.8 * u, y: Y(p) + dy * u, 'font-size': (innerWidth < 600 ? 4 : 2.8) * u, fill: 'currentColor', 'font-weight': bold ? 700 : 400 }); t.textContent = s; return t; };
  return S('svg', { viewBox: `${cx - size / 2} ${cy - size / 2} ${size} ${size}`, class: 'simmap', role: 'img', 'aria-label': label === 'ops' ? 'Simulated Operations map of vehicles and stops' : 'Simulated map of your vehicle' },
    ...stops.filter((p) => p.id !== 'depot').flatMap((p) => [S('circle', { cx: X(p), cy: Y(p), r: 1 * u, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.35 * u }), text(p, p.name, -0.8)]),
    S('rect', { x: X(DEPOT) - 1.3 * u, y: Y(DEPOT) - 1.3 * u, width: 2.6 * u, height: 2.6 * u, fill: 'currentColor' }), text(DEPOT, 'Depot', 3.4, true),
    ...list.filter((x) => x.tracker.state.last).flatMap((x, n) => { const p = x.tracker.state.last; return [S('circle', { cx: X(p), cy: Y(p), r: 1.6 * u, fill: x.v.color, stroke: '#fff', 'stroke-width': 0.4 * u, opacity: lost(x) ? 0.4 : 1 }), text(p, x.v.name, 1 - n * 3, true)]; }));
}

// ---------- screen ----------
const RULES = { radius: [30, 500, 'Enter a distance from 30 to 500 meters.'], minutes: [0.5, 8, 'Enter a time from 0.5 to 8 minutes.'] };
function setting(label, name, value, apply) {
  const [lo, hi, msg] = RULES[name];
  const el = field({ label, name, type: 'number', value, step: 'any', min: lo });
  el.querySelector('input').addEventListener('input', (e) => { const n = Number(e.target.value), ok = e.target.value !== '' && n >= lo && n <= hi; setWarning(e.target, ok ? '' : msg); if (ok) { apply(n); reset(); paint(); } });
  return el;
}
export function simulation() {
  if (!units) reset();
  const live = h('div', { class: 'stack' }), view = h('div', {});
  const play = btn('Start', () => { if (now >= END) reset(); playing = !playing; paint(); }, 'primary');
  const pick = (label, options, value, on) => field({ label, name: label, options, value, onInput: (e) => { on(e.target.value); paint(); } });
  const clockEl = h('p', { class: 'clock-read', 'aria-live': 'off' });
  const controls = card('Simulated shift', h('div', {}, clockEl,
    h('div', { class: 'actions' }, play, btn('Skip 10 minutes', () => { advance(now + 600); paint(); }), btn('Restart', () => { reset(); paint(); })),
    h('div', { class: 'grid' },
      pick('Speed', [['30', 'Slow'], ['120', 'Normal'], ['600', 'Fast']], String(speed), (v) => { speed = Number(v); }),
      pick('Show on map', [['all', 'All vehicles'], ['field', 'Field teams'], ['aftercare', 'Aftercare Coordinators'], ...VEHICLES.map((v) => [v.id, v.name])], filter, (v) => { filter = v; }),
      setting('Arrival distance (meters)', 'radius', settings.radius, (n) => { settings.radius = n; }),
      setting('Stationary time (minutes)', 'minutes', settings.dwell / 60, (n) => { settings.dwell = n * 60; })),
    h('p', { class: 'hint' }, 'Synthetic clients and straight-line movement, not roads or live traffic. Changing a detection setting restarts the shift.')));
  const clients = VEHICLES.flatMap((v) => v.legs.map((l) => [l.to.id, `${l.to.name} (${v.name})`]));
  const clientCard = card('What the client sees', h('div', {}, pick('Client link', clients, client, (v) => { client = v; eta = null; }), view, h('div', { class: 'actions' }, btn('Refresh arrival time', () => { eta = null; paint(); }))));

  function clientView() {
    const u = units.find((x) => x.stops.some((s) => s.id === client)), s = u.tracker.state, idx = u.stops.findIndex((p) => p.id === client), dest = u.stops[idx];
    if (s.events.some((e) => e.type === 'arrived' && e.stop === client)) return h('p', { class: 'gate good' }, 'Your team has arrived. Vehicle tracking has ended.');
    if (!(s.phase === 'driving' && s.next === idx && s.revealed)) return empty('Your vehicle will appear once it is heading to you.');
    if (!eta || eta.id !== client) eta = { id: client, at: now, mins: Math.max(5, Math.round(metres(s.last, dest) / (40000 / 60) / 5) * 5) };
    return h('div', {}, h('p', { class: 'gate good' }, `On the way. About ${eta.mins} minutes, arriving near ${clock(eta.at + eta.mins * 60)} (calculated ${clock(eta.at)}).`), lost(u) ? h('p', { class: 'gate bad' }, `Position last updated ${clock(u.seen)}.`) : null, mapOf([u], [dest], 'client'));
  }
  function events() {
    const rows = units.flatMap((u) => u.tracker.state.events.map((e) => ({ u, e, real: u.truth.find((x) => x.type === e.type && x.stop === e.stop) }))).sort((a, b) => b.e.t - a.e.t);
    if (!rows.length) return empty('No arrivals or departures detected yet.');
    return h('ul', { class: 'simlist' }, rows.map(({ u, e, real }) => h('li', {}, h('span', { class: 'dot', style: { background: u.v.color } }),
      h('div', {}, h('strong', {}, `${clock(e.t)} · ${u.v.name}`), h('span', { class: 'sub' }, `${e.type === 'arrived' ? 'Arrived at' : 'Left for'} ${nameOf(u, e.stop)}${e.manual ? ' (corrected by Operations)' : ''}${real ? `. Actual: ${clock(real.t)}` : ''}`)))));
  }
  paint = () => {
    play.textContent = playing ? 'Pause' : now >= END ? 'Play again' : now > START ? 'Resume' : 'Start';
    clockEl.textContent = clock(now);
    const shown = units.filter((u) => filter === 'all' || u.v.kind === filter || u.v.id === filter);
    live.replaceChildren(
      card('Operations map', h('div', {}, mapOf(shown, shown.flatMap((u) => u.stops), 'ops'),
        h('ul', { class: 'simlist' }, shown.map((u) => { const [text, kind] = status(u), s = u.tracker.state; return h('li', {}, h('span', { class: 'dot', style: { background: u.v.color } }), h('div', {}, h('strong', {}, u.v.name), h('span', { class: 'sub' }, u.v.note)),
          h('div', { class: 'simstate' }, chip(text, kind), lost(u) ? chip(`No signal since ${clock(u.seen)}`, 'warn') : null, s.alert ? btn('Mark arrived', () => { u.tracker.correct(); paint(); }) : null)); })))),
      card('Detected events', events()));
    view.replaceChildren(clientView());
  };
  clearInterval(timer);
  timer = setInterval(() => {
    if (!live.isConnected) { clearInterval(timer); playing = false; return; }
    if (!playing) return;
    advance(now + speed / 2); if (now >= END) playing = false; paint();
  }, 500);
  paint();
  return h('div', { class: 'stack' }, controls, clientCard, live);
}
