import assert from 'node:assert/strict';
import { actions, TB, session, getCase } from '../src/store.js';
import { startSession } from '../src/pqc.js';
import { seedAll } from '../src/seed.js';
import { ymd, addDays } from '../src/capture.js';
import { SLOTS, dayMap, personSlot, teamSlot, setSlots, fieldTeams, defaultOffice, bookingProblems, slotStart, weeklyDates, lastSchedulable, officeAreas, rolesOf, isOpen, BOOKING_ROLE_CHOICES, shiftsFor, teamDuty, aftercareProblems, nextArrival, shiftLoad } from '../src/availability.js';
import { POINTS } from '../src/intake-spec.js';
import { scheduleColumns } from '../src/grid.js';
import { addOperations } from './simulate.mjs';

let n = 0; const t = async (name, f) => { try { await f(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };
await startSession('Operations Lead'); session.role = 'ops';
const day = addDays(ymd(new Date()), 30), office = defaultOffice();
const team = (name) => fieldTeams(office).find((x) => x.name === name);
const who = (first) => TB.rows('hr.employee').find((e) => e.first_name === first).employee_id;

await t('a day has 48 half-hour intervals from midnight to midnight', () => { assert.equal(SLOTS, 48); assert.equal(slotStart(day, 0).getHours(), 0); assert.equal(ymd(slotStart(day, 48)), addDays(day, 1)); });
await t('a blank interval means available', () => { assert.equal(personSlot(dayMap(day), who('Gina'), 18), null); assert.equal(teamSlot(dayMap(day), team('Team Aster'), 18), null); });
for (const status of ['scheduled', 'on_call', 'vacation', 'unavailable']) await t(`a member who is ${status} makes every team they belong to unavailable`, () => {
  setSlots([who('Gina')], [day], [18], status); const m = dayMap(day);
  assert.equal(personSlot(m, who('Gina'), 18).status, status);
  for (const name of ['Team Aster', 'Team Dogwood']) assert.equal(teamSlot(m, team(name), 18).status, 'unavailable');
  assert.equal(teamSlot(m, team('Team Birch'), 18), null);
  assert.ok(bookingProblems(team('Team Aster').service_team_id, slotStart(day, 18).toISOString(), slotStart(day, 19).toISOString()).length);
});
await t('marking available clears only the chosen interval', () => { setSlots([who('Gina')], [day], [18, 19, 20], 'vacation'); setSlots([who('Gina')], [day], [19], 'available'); const m = dayMap(day); assert.equal(personSlot(m, who('Gina'), 18).status, 'vacation'); assert.equal(personSlot(m, who('Gina'), 19), null); assert.equal(personSlot(m, who('Gina'), 20).status, 'vacation'); });
await t('schedules repeat weekly and stop two years ahead', () => { assert.equal(weeklyDates(day, addDays(day, 21)).length, 4); assert.ok(weeklyDates(day, '2999-01-01').at(-1) <= lastSchedulable()); });
await t('role selection limits the columns; Field Team shows teams, not their members', () => {
  const m = dayMap(day), cols = (...r) => scheduleColumns(office, new Set(r), m);
  assert.ok(cols().every((c) => !c.team)); assert.equal(cols('field_team').length, 4); assert.ok(cols('field_team').every((c) => c.team));
  assert.equal(cols('guide').length, 3); assert.equal(cols('guide', 'veterinarian').length, 6); assert.equal(cols('care_coordinator').length, 1);
  assert.equal(cols('field_team', 'operations').length, 5);
});
await t('the intake specification holds all 102 data points once', () => { assert.equal(POINTS.length, 102); assert.equal(new Set(POINTS.map((p) => p.id || p.code || p[0])).size, 102); });
await t('office, staff profile, licensure, DEA and field team are stored', async () => {
  const r = await addOperations();
  assert.equal(officeAreas(r.office).length, 1); assert.deepEqual(rolesOf(r.vet), ['veterinarian']);
  assert.deepEqual(TB.where('hr.vet_licensure', { employee_id: r.vet }).map((l) => l.state_code), ['MN', 'WI']);
  assert.equal(TB.one('hr.dea_registration', { employee_id: r.vet }).control_number, 'DEMO-TEST-1');
  assert.equal(TB.find('hr.office', r.office).state_code, 'MN');
  assert.equal(TB.where('sched.service_team_area', { service_team_id: r.team }).length, 1);
  assert.equal(fieldTeams(r.office).length, 1); assert.equal(fieldTeams(office).length, 4);
});
await t('a new field team can be booked', async () => {
  const c = TB.rows('party.client')[0], p = TB.rows('party.patient').find((x) => x.client_id === c.client_id);
  const r = await actions.addAppointment({ client_id: c.client_id, patient_id: p.patient_id, team_id: team('Team Dogwood').service_team_id, date: addDays(day, 3), time: '09:00', duration: 60, type: 'euthanasia' });
  assert.ok(r.id, r.error); assert.ok(TB.find('sched.appointment', r.id).team_id);
  const m = dayMap(addDays(day, 3)); assert.equal(personSlot(m, who('Gina'), 18).status, 'scheduled'); assert.equal(teamSlot(m, team('Team Aster'), 18).status, 'unavailable');
});
await t('guides and veterinarians are scheduled only through a team booking', async () => {
  const r = await actions.setSchedule([who('Gina')], [addDays(day, 5)], [20], 'scheduled');
  assert.ok(r.error); assert.equal(personSlot(dayMap(addDays(day, 5)), who('Gina'), 20), null);
});
await t('only a team whose members are both free for the whole visit is offered', () => {
  const d = addDays(day, 6); setSlots([who('Gina')], [d], [19], 'vacation'); const m = dayMap(d);
  const ids = (n) => [team(n).guide_id, team(n).veterinarian_id];
  assert.equal(isOpen(m, ids('Team Aster'), [18, 19]), false); assert.equal(isOpen(m, ids('Team Aster'), [20, 21]), true); assert.equal(isOpen(m, ids('Team Birch'), [18, 19]), true);
  assert.ok(!BOOKING_ROLE_CHOICES.some(([k]) => k === 'guide' || k === 'veterinarian'));
});
const iso = (d, h, m = 0) => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`).toISOString();
await t('each role has a morning and afternoon shift with the standard hours', () => {
  const hrs = (r) => shiftsFor(office, r).map((s) => `${s.start_time}-${s.end_time}`);
  for (const r of ['field_team', 'care_coordinator', 'aftercare']) assert.deepEqual(hrs(r), ['08:00-13:00', '13:00-18:00']);
  assert.deepEqual(hrs('operations'), ['10:00-15:00', '15:00-20:00']);
});
await t('normal visits need a shift; emergency visits can be at any time', () => {
  const id = team('Team Birch').service_team_id, d = addDays(day, 20), why = (a, b, o) => bookingProblems(id, iso(d, a), iso(d, b), o);
  assert.deepEqual(why(12, 14), []); assert.ok(why(18, 19).length); assert.ok(why(7, 9).length);
  assert.deepEqual(why(18, 19, { emergency: true }), []); assert.deepEqual(why(2, 3, { emergency: true }), []);
});
await t('a Monday through Thursday assignment skips Friday to Sunday', async () => {
  const s = (await actions.saveShift(null, { office_id: office, shift_role: 'field_team', name: 'Evening', start_time: '18:00', end_time: '22:00', day_pattern: 'daily' })).id;
  let d = addDays(day, 70); while (new Date(`${d}T12:00`).getDay() !== 1) d = addDays(d, 1);
  const r = await actions.scheduleShift(s, [team('Team Birch').service_team_id], d, addDays(d, 13), 'mon_thu'); assert.equal(r.n, 8);
  assert.ok(teamDuty(d, team('Team Birch').service_team_id).has(36)); assert.equal(teamDuty(addDays(d, 4), team('Team Birch').service_team_id).size, 0);
  assert.equal((await actions.scheduleShift(s, [team('Team Birch').service_team_id], d, addDays(d, 13), 'daily', true)).n, 8);
});
await t('the stored intake record follows later booking, contact and cancellation changes', async () => {
  const d = addDays(day, 9), answers = { D16: 'Declining quickly', D51: 'euthanasia' };
  const form = { first_name: 'Test', last_name: 'Family', phones: [{ number: '6125550142', primary: true }], answers, home: {}, service: {}, memorials: [], rfs: {}, rfsFlags: [], comm: {}, pet_name: 'Biscuit', species: 'canine', weight: '', primary_vet: null, referring_vet: null };
  const r = await actions.saveGuided(form); assert.ok(r.id, r.error);
  const c = getCase(r.id), val = (code) => TB.one('casework.intake_data_point', { case_id: c.caseId, point_code: code }).value_text;
  assert.ok(!val('D43'));
  const a = await actions.addAppointment({ client_id: c.clientId, patient_id: c.patientId, team_id: team('Team Birch').service_team_id, date: d, time: '09:00', duration: 60, type: 'euthanasia' });
  assert.ok(a.id, a.error); assert.equal(val('D43'), 'Team Birch'); assert.equal(val('D41'), d);
  await actions.addLog(c.id, 'Called back'); assert.ok(val('D76'));
  await actions.editCase(c.id, { ...form, last_name: 'Renamed', pet_name: 'Scout' }); assert.equal(val('D01'), 'Test Renamed'); assert.equal(val('D09'), 'Scout');
  await actions.cancelAppointment(a.id); for (const code of ['D41', 'D42', 'D43']) assert.ok(!val(code), code);
});
await t('travel counts: about three field visits and seven aftercare visits fit a shift', async () => {
  let d = addDays(day, 100);
  const [am] = shiftsFor(office, 'field_team'), [acm] = shiftsFor(office, 'aftercare'), birch = team('Team Birch').service_team_id, alma = who('Alma');
  await actions.scheduleShift(am.shift_id, [birch], d, d, 'daily'); await actions.scheduleShift(acm.shift_id, [alma], d, d, 'daily');
  const c = TB.rows('casework.case_file').find((x) => x.patient_id), fits = async (dur, problems, book) => { const times = []; for (let time; times.length < 20 && (time = nextArrival(d, dur, problems));) { const r = await book(time); assert.ok(r.id, r.error); times.push(time); } return times; };
  assert.deepEqual(await fits(60, (s, e) => bookingProblems(birch, s, e), (time) => actions.addAppointment({ client_id: c.client_id, patient_id: c.patient_id, team_id: birch, date: d, time, duration: 60, type: 'euthanasia' })), ['08:30', '10:00', '11:30']);
  const ac = await fits(10, (s, e) => aftercareProblems(alma, s, e), (time) => actions.addAftercareVisit({ case_id: c.case_id, employee_id: alma, date: d, time }));
  assert.equal(ac.length, 7); assert.equal(ac[0], '08:30'); assert.equal(ac[1], '09:10');
  assert.deepEqual(shiftLoad(acm, d, alma), { booked: 7, capacity: 7 }); assert.equal(shiftLoad(am, d, birch).capacity, 3);
});
console.log(`${n} passed`);
