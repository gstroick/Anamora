import assert from 'node:assert/strict';
import { createTracker, DEFAULTS } from '../src/tracking.js';
import { VEHICLES, DEPOT, stopsOf, track } from '../src/simdata.js';
assert.deepEqual(DEFAULTS, { radius: 150, dwell: 120 });
let worst = 0;
VEHICLES.forEach((v, i) => {
  const { pings, truth } = track(v, i), tr = createTracker(DEPOT, stopsOf(v));
  let corrected = 0;
  for (const p of [...pings].sort((a, b) => a.at - b.at || a.t - b.t)) { tr.feed(p); if (tr.state.alert) { tr.correct(); corrected++; } }
  const got = tr.state.events;
  assert.deepEqual(got.map((e) => e.type + e.stop), truth.map((e) => e.type + e.stop), v.name);
  got.forEach((e, k) => { worst = Math.max(worst, Math.abs(e.t - truth[k].t)); });
  assert.equal(corrected, v.id === 'cedar' ? 1 : 0, `${v.name} corrections`);
});
assert.ok(worst <= 90, `worst timing error ${worst}s`);
console.log(`tracking: ${VEHICLES.length} vehicles detected, worst timing difference ${worst}s`);
