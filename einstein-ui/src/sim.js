// Operations screen: GPS simulation of arrival and departure detection, Operations map and client link.
import { h, hhmm } from './util.js';
import { field, chip, btn, card, setWarning, empty } from './ui.js';
import { streetMap } from './streetmap.js';
import { createTracker, metres, DEFAULTS } from './tracking.js';
import { VEHICLES, DEPOT, START, stopsOf, track, positionAt } from './simdata.js';

const tracks = VEHICLES.map(track);
const END = Math.max(...tracks.map((r) => r.pings.at(-1).t));
const settings = { radius: DEFAULTS.radius, dwell: DEFAULTS.dwell };
let now = START, units, playing = false, speed = 120, filter = 'all', client = 'c1', eta = null, timer = null, maps = [], paint = () => {};
const TICK = 100, SPEED = 40000 / 3600; // screen refresh in milliseconds; assumed driving speed in metres per second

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
/** Where each vehicle is drawn. During a signal loss it stays, faded, at the last position received. */
function markers(list) {
  const at = list.map((u) => {
    const silent = u.loss && now >= u.loss.from && now < u.loss.to;
    return { id: u.v.id, name: u.v.name, color: u.v.color, faded: lost(u), ...positionAt(u.path, silent ? u.seen : now) };
  });
  const home = at.filter((p) => metres(p, DEPOT) < 60); // side by side while parked together
  home.forEach((p, n) => { p.shift = (n - (home.length - 1) / 2) * 28; p.heading = 0; });
  return at;
}
function mapPanel(label, tall) {
  const el = h('div', { class: `streetmap${tall ? ' tall' : ''}` }), m = streetMap(el, label);
  maps.push(m);
  return { el, m };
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
  maps.forEach((m) => m.destroy()); maps = [];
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
    h('p', { class: 'hint' }, 'Synthetic clients. Vehicles follow real streets at a steady 40 km/h, without live traffic. Changing a detection setting restarts the shift.')));
  const clients = VEHICLES.flatMap((v) => v.legs.map((l) => [l.to.id, `${l.to.name} (${v.name})`]));
  const view = h('div', {}), own = mapPanel('Simulated map of your vehicle'), ops = mapPanel('Simulated Operations map of vehicles and stops', true);
  const clientCard = card('What the client sees', h('div', {}, pick('Client link', clients, client, (v) => { client = v; eta = null; }), view, own.el, h('div', { class: 'actions' }, btn('Refresh arrival time', () => { eta = null; paint(); }))));
  const fleet = h('ul', { class: 'simlist' }), log = h('div', {});
  const opsCard = card('Operations map', h('div', {},
    h('div', { class: 'actions mapfit' }, btn('Fit vehicles and stops', () => ops.m.fit([DEPOT, ...VEHICLES.flatMap(stopsOf)])), btn('Whole service area', () => ops.m.fitArea())),
    ops.el, h('p', { class: 'hint' }, 'Zoom with the + and − buttons, the mouse wheel or a two-finger pinch. Drag to move. The dashed line marks the counties served.'), fleet));
  const live = h('div', { class: 'stack' }, opsCard, card('Detected events', log));
  ops.m.fit([DEPOT, ...VEHICLES.flatMap(stopsOf)]);

  const seen = {}; // lists are rebuilt only when their content changes, so their buttons stay clickable
  const changed = (key, value) => { if (seen[key] === value) return false; seen[key] = value; return true; };
  function clientView() {
    const u = units.find((x) => x.stops.some((s) => s.id === client)), s = u.tracker.state, idx = u.stops.findIndex((p) => p.id === client), dest = u.stops[idx];
    const arrived = s.events.some((e) => e.type === 'arrived' && e.stop === client);
    const visible = !arrived && s.phase === 'driving' && s.next === idx && s.revealed;
    own.el.hidden = !visible;
    if (!visible) {
      if (changed('view', arrived ? 'arrived' : 'waiting')) view.replaceChildren(arrived ? h('p', { class: 'gate good' }, 'Your team has arrived. Vehicle tracking has ended.') : empty('Your vehicle will appear once it is heading to you.'));
      return;
    }
    if (!eta || eta.id !== client) eta = { id: client, at: now, mins: Math.max(5, Math.round(positionAt(u.path, u.seen).left / SPEED / 60 / 5) * 5) };
    const [car] = markers([u]);
    if (changed('view', `${client} ${eta.at} ${lost(u) ? u.seen : ''}`)) view.replaceChildren(h('p', { class: 'gate good' }, `On the way. About ${eta.mins} minutes, arriving near ${clock(eta.at + eta.mins * 60)} (calculated ${clock(eta.at)}).`), ...(lost(u) ? [h('p', { class: 'gate bad' }, `Position last updated ${clock(u.seen)}.`)] : []));
    const fresh = changed('ownFit', client);
    if (fresh) own.m.setStops([dest]);
    own.m.setVehicles([car]);
    if (fresh || !own.m.contains(car)) own.m.fit([car, dest]);
  }
  function events() {
    const rows = units.flatMap((u) => u.tracker.state.events.map((e) => ({ u, e, real: u.truth.find((x) => x.type === e.type && x.stop === e.stop) }))).sort((a, b) => b.e.t - a.e.t);
    if (!rows.length) return empty('No arrivals or departures detected yet.');
    return h('ul', { class: 'simlist' }, rows.map(({ u, e, real }) => h('li', {}, h('span', { class: 'dot', style: { background: u.v.color } }),
      h('div', {}, h('strong', {}, `${clock(e.t)} · ${u.v.name}`), h('span', { class: 'sub' }, `${e.type === 'arrived' ? 'Arrived at' : 'Left for'} ${nameOf(u, e.stop)}${e.manual ? ' (corrected by Operations)' : ''}${real ? `. Actual: ${clock(real.t)}` : ''}`)))));
  }
  paint = () => {
    play.textContent = playing ? 'Pause' : now >= END ? 'Play again' : now > START ? 'Resume' : 'Start';
    clockEl.textContent = clock(Math.floor(now));
    const shown = units.filter((u) => filter === 'all' || u.v.kind === filter || u.v.id === filter);
    if (changed('stops', filter)) ops.m.setStops([DEPOT, ...shown.flatMap((u) => u.stops).filter((p) => p.id !== 'depot')]);
    ops.m.setVehicles(markers(shown));
    const rows = shown.map((u) => ({ u, state: status(u), silent: lost(u) ? clock(u.seen) : '', alert: u.tracker.state.alert }));
    if (changed('fleet', JSON.stringify(rows.map((r) => [r.u.v.id, r.state, r.silent, r.alert])))) {
      fleet.replaceChildren(...rows.map(({ u, state: [text, kind], silent, alert }) => h('li', {}, h('span', { class: 'dot', style: { background: u.v.color } }), h('div', {}, h('strong', {}, u.v.name), h('span', { class: 'sub' }, u.v.note)),
        h('div', { class: 'simstate' }, chip(text, kind), silent ? chip(`No signal since ${silent}`, 'warn') : null, alert ? btn('Mark arrived', () => { u.tracker.correct(); paint(); }) : null))));
    }
    if (changed('events', JSON.stringify(units.map((u) => u.tracker.state.events.length)))) log.replaceChildren(events());
    clientView();
  };
  clearInterval(timer);
  let onScreen = false;
  timer = setInterval(() => {
    if (live.isConnected) onScreen = true;
    else { if (onScreen) { clearInterval(timer); playing = false; } return; }
    if (!playing) return;
    advance(now + (speed * TICK) / 1000); if (now >= END) playing = false; paint();
  }, TICK);
  paint();
  return h('div', { class: 'stack' }, controls, clientCard, live);
}
