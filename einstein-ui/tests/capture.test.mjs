// Run: node tests/capture.test.mjs  Pure logic for the data-capture rules.
import assert from 'node:assert/strict';
import * as C from '../src/capture.js';
let n = 0; const t = (name, f) => { try { f(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

t('pounds convert to kilograms and kilograms pass through', () => { assert.equal(C.weightToKg(10, 'lbs'), 4.54); assert.equal(C.weightToKg(12.5, 'kg'), 12.5); assert.equal(C.weightToKg('', 'lbs'), null); assert.equal(C.weightToKg(-1, 'lbs'), null); });
const BR = [{ breed_id: 'a', name: 'Beagle', adult_weight_min_kg: 9, adult_weight_max_kg: 11.3 }, { breed_id: 'b', name: 'Mastiff', adult_weight_min_kg: 54, adult_weight_max_kg: 104 }];
t('estimated weight below the breed minimum warns with the difference', () => { const r = C.weightRangeCheck({ weight: '7', weight_unit: 'kg', weight_basis: 'estimated', breed1: 'a' }, BR); assert.ok(r && r.below); assert.match(r.message, /below the minimum weight of 9 kg by 2 kg/); });
t('estimated weight above the maximum reports the excess, in the unit entered', () => { const r = C.weightRangeCheck({ weight: '40', weight_unit: 'lbs', weight_basis: 'estimated', breed1: 'a' }, BR); assert.ok(r && !r.below); assert.match(r.message, /above the maximum weight of 24\.9 lbs by 15\.1 lbs/); });
t('two breeds use the lowest minimum and the highest maximum', () => { assert.equal(C.weightRangeCheck({ weight: '60', weight_unit: 'kg', weight_basis: 'estimated', breed1: 'a', breed2: 'b' }, BR), null); const r = C.weightRangeCheck({ weight: '5', weight_unit: 'kg', weight_basis: 'estimated', breed1: 'a', breed2: 'b' }, BR); assert.match(r.message, /below the minimum weight of 9 kg by 4 kg/); });
t('actual weights are checked too, and an unknown breed uses the species range', () => { const r = C.weightRangeCheck({ weight: '500', weight_unit: 'kg', weight_basis: 'actual', breed1: 'a' }, BR); assert.match(r.message, /^The weight of 500 kg is above the maximum weight of 11\.3 kg/); const u = C.weightRangeCheck({ weight: '500', weight_unit: 'kg', weight_basis: 'actual', breed1: 'zz', species: 'canine' }, BR.map((b) => ({ ...b, species_code: 'canine' }))); assert.match(u.message, /above the maximum weight of 104 kg/); assert.equal(C.weightRangeCheck({ weight: '50', weight_unit: 'kg', weight_basis: 'actual', breed1: 'zz', species: 'canine' }, BR.map((b) => ({ ...b, species_code: 'canine' }))), null); });

t('weight defaults to pounds', () => assert.equal(Math.round(C.weightToKg(22) * 100) / 100, 9.98));
t('kilograms display back as pounds', () => assert.equal(C.kgToLbs(4.5359237), 10));
t('phone numbers normalise to E.164 and reject junk', () => { assert.equal(C.toE164('(612) 555-0142'), '+16125550142'); assert.equal(C.toE164('612-555'), null); });
t('a list shows saved entries plus exactly one blank', () => { const l = C.withOneBlank([{ number: '1' }, { number: '' }], () => ({ number: '' })); assert.equal(l.length, 2); assert.equal(l.filter((x) => !x.number).length, 1); assert.equal(C.withOneBlank([], () => ({ number: '' })).length, 1); });
t('one primary phone is required and labels are checked', () => {
  const ok = C.cleanPhones([{ number: '6125550142', label: 'mobile', primary: true }, { number: '', label: 'home', primary: false }]); assert.equal(ok.errors.length, 0); assert.equal(ok.rows.length, 1);
  const two = C.cleanPhones([{ number: '6125550142', label: 'mobile', primary: true }, { number: '6125550143', label: 'work', primary: true }]); assert.equal(two.rows.filter((r) => r.is_primary).length, 1);
  assert.equal(C.cleanPhones([{ number: '6125550142', label: 'mobile', primary: false }]).rows[0].is_primary, true);
  assert.ok(C.cleanPhones([{ number: '123', label: 'mobile', primary: true }]).errors.length); });
t('urgency is a date with a start and an end time', () => { const u = C.urgencyWindow('2026-12-14', '09:00', '12:00'); assert.ok(new Date(u.end) > new Date(u.start)); assert.ok(C.urgencyWindow('2026-12-14', '12:00', '09:00').error); assert.ok(C.urgencyWindow('2026-12-14', '', '09:00').error); assert.equal(C.urgencyWindow('', '', '').start, null); });
const base = () => ({ first_name: 'Ana', last_name: 'Rivera', phones: [{ number: '6125550142', label: 'mobile', primary: true }], home: { line1: '1 Main St', line2: '', city: 'Edina', state: 'MN', zip: '55424' }, serviceSame: true, reps: [], pet_name: 'Maple', species: 'canine', sex: 'female', weight: '22', weight_unit: 'lbs' });
t('a complete intake validates', () => assert.deepEqual(C.validateIntake(base()), []));
t('separate first and last name are required', () => { const d = base(); d.last_name = ''; assert.ok(C.validateIntake(d).some((e) => /last name/i.test(e))); });
t('address needs street, city, state and zip', () => { const d = base(); d.home.zip = '55'; assert.ok(C.validateIntake(d).length); });
t('a different service address is validated too', () => { const d = base(); d.serviceSame = false; d.service = { line1: '', city: '', state: 'MN', zip: '' }; assert.ok(C.validateIntake(d).length); });
t('date of birth and estimated age are mutually exclusive', () => { const d = base(); d.birth_date = '2015-01-01'; d.age_years = '9'; assert.ok(C.validateIntake(d).length); });
t('a representative with a name needs a role and contact', () => { const d = base(); d.reps = [{ first_name: 'Sam', last_name: 'Lee', role: 'co_owner', phones: [{ number: '6125550199', label: 'work', primary: true }] }]; assert.deepEqual(C.validateIntake(d), []); });
t('SMS carries the same four topics, with surveys third', () => { assert.equal(C.SMS_TOPICS[2][0], 'post_visit_surveys'); assert.equal(C.SMS_TOPICS[3][1], 'Pet Parent Resources'); assert.equal(C.EMAIL_TOPICS.length, 4); assert.equal(C.SMS_TOPICS.length, 4); });
t('phone identifiers and durations', () => { assert.deepEqual(C.PHONE_LABELS.map((x) => x[1]), ['Home', 'Mobile', 'Work', 'Other']); assert.deepEqual(C.DURATIONS, [15, 30, 45, 60]); });
t('date navigation by day and week', () => { assert.equal(C.addDays('2026-12-12', -1), '2026-12-11'); assert.equal(C.addDays('2026-12-12', 7), '2026-12-19'); assert.equal(C.addDays('2026-12-30', 3), '2027-01-02'); });
t('next five days', () => assert.deepEqual(C.viewDays('2026-12-12', 'five'), ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']));
const A = (team, s, e) => ({ appointment_id: s + team, service_team_id: team, window_start: `2026-12-12T${s}:00`, window_end: `2026-12-12T${e}:00`, status: 'scheduled' });
t('back-to-back appointments of one team form one coloured run', () => { const r = C.mergeRuns([A('a', '10:00', '11:00'), A('a', '11:00', '11:30'), A('b', '10:00', '10:30'), A('a', '13:00', '14:00')]); assert.equal(r.filter((x) => x.team === 'a').length, 2); assert.equal(r.find((x) => x.team === 'a').items.length, 2); });
t('slot span is in half hours from the first visible hour', () => { const [r] = C.mergeRuns([A('a', '10:00', '11:30')]); const s = C.slotSpan(r, 7, 20); assert.equal(s.row, 6); assert.equal(s.rows, 3); });
t('month grid pads to whole weeks', () => { const w = C.monthGrid(2026, 11); assert.ok(w.every((x) => x.length === 7)); assert.equal(w.flat().filter(Boolean).length, 31); assert.equal(w[0][2], '2026-12-01'); });
t('a team cannot be double booked but others can overlap', () => { const ex = [A('a', '10:00', '11:00')]; assert.equal(C.conflicts(ex, A('a', '10:30', '11:00')).length, 1); assert.equal(C.conflicts(ex, A('b', '10:30', '11:00')).length, 0); assert.equal(C.conflicts(ex, A('a', '11:00', '11:30')).length, 0); });
console.log(`${n} passed`);
