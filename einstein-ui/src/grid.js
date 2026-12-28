// Day grid used by the Staff Schedule and the Care Coordinator availability view: one column per person or team, 48 half-hour rows from midnight to midnight.
import { h } from './util.js';
import { check } from './ui.js';
import * as TB from './tables.js';
import { SLOTS, ROLE_CHOICES, STAFF_ROLES, slotText, statusLabel, fullName, rolesOf, fieldTeams, personSlot, teamSlot, teamDuty, personDuty } from './availability.js';

export const ROW = 17;                 // pixels per half hour: 7 AM to 7 PM fits in one view
const scroll = new Map();              // scroll position per screen, so a redraw does not jump

export const legend = (items = ['available', 'scheduled', 'on_call', 'vacation', 'unavailable']) =>
  h('ul', { class: 'legend', 'aria-label': 'Legend' }, items.map((k) => h('li', {}, h('i', { class: 'swatch s-' + k, 'aria-hidden': 'true' }, k === 'vacation' ? 'V' : ''), statusLabel(k))));

/** columns: [{ label, sub, cell(i) -> null | { status, title, text } }]. selection: Set of "col:slot" (makes cells selectable). */
export function dayGrid({ columns, key, selection, onSelect, onCell, label }) {
  if (!columns.length) return h('p', { class: 'empty' }, 'No staff or field teams match the selected criteria.');
  const cells = columns.map(() => []);
  let anchor = null, dragging = false, dragged = false, base = null;
  const paint = () => { cells.forEach((col, c) => col.forEach((el, i) => { const on = selection.has(`${c}:${i}`); el.classList.toggle('sel', on); el.setAttribute('aria-pressed', String(on)); })); onSelect(); };
  const rect = (from, to) => { for (let c = Math.min(from[0], to[0]); c <= Math.max(from[0], to[0]); c++) for (let i = Math.min(from[1], to[1]); i <= Math.max(from[1], to[1]); i++) selection.add(`${c}:${i}`); };
  const down = (e, c, i) => { if (!selection || e.pointerType !== 'mouse' || e.button !== 0) return; dragging = true; dragged = false; base = new Set(selection); anchor = e.shiftKey && anchor ? anchor : [c, i];
    document.addEventListener('pointerup', () => { dragging = false; }, { once: true }); };
  const over = (c, i) => { if (!dragging) return; dragged = true; selection.clear(); base.forEach((k) => selection.add(k)); rect(anchor, [c, i]); paint(); };
  const click = (e, c, i) => {
    if (!selection) return onCell && onCell(c, i);
    if (dragged) { dragged = false; return; }
    if (e.shiftKey && anchor) rect(anchor, [c, i]); else { const k = `${c}:${i}`; selection.has(k) ? selection.delete(k) : selection.add(k); anchor = [c, i]; }
    paint();
  };
  const g = h('div', { class: 'dgrid', role: 'group', 'aria-label': label, style: { gridTemplateColumns: `68px repeat(${columns.length}, minmax(124px, 1fr))`, gridTemplateRows: `44px repeat(${SLOTS}, ${ROW}px)` } },
    h('div', { class: 'dcorner' }, 'Time'), columns.map((col) => h('div', { class: 'dhead', title: col.sub || '' }, h('strong', {}, col.label), col.sub ? h('small', {}, col.sub) : null)));
  for (let i = 0; i < SLOTS; i++) {
    g.append(h('div', { class: 'dtime' + (i % 2 ? '' : ' hr'), style: { gridColumn: '1', gridRow: String(i + 2) } }, i % 2 ? '' : slotText(i)));
    columns.forEach((col, c) => {
      const v = col.cell(i), status = v ? v.status : 'available';
      const duty = col.duty?.has(i);
      const el = h('button', { type: 'button', class: `dcell s-${status}${duty ? ' onduty' : ''}${i % 2 ? '' : ' hr'}`, style: { gridColumn: String(c + 2), gridRow: String(i + 2) }, 'data-col': c, 'data-slot': i, tabIndex: c === 0 && i === 14 ? 0 : -1,
        'aria-label': `${col.label}, ${slotText(i)}, ${statusLabel(status)}${duty ? ', on shift' : ''}${v && v.title ? ', ' + v.title : ''}`, title: `${slotText(i)} ${col.label}: ${statusLabel(status)}${v && v.title ? ' (' + v.title + ')' : ''}`,
        onClick: (e) => click(e, c, i), onPointerdown: (e) => down(e, c, i), onPointerenter: () => over(c, i) }, v && v.text ? h('span', { class: 'ctext' }, v.text) : v && v.status === 'vacation' ? 'V' : '');
      cells[c][i] = el; g.append(el);
    });
  }
  g.addEventListener('keydown', (e) => {
    const t = e.target.closest('.dcell'); if (!t) return;
    const move = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!move) return;
    const n = cells[Number(t.dataset.col) + move[0]]?.[Number(t.dataset.slot) + move[1]]; e.preventDefault(); if (n) { t.tabIndex = -1; n.tabIndex = 0; n.focus(); }
  });
  const box = h('div', { class: 'dscroll' }, g);
  box.addEventListener('scroll', () => scroll.set(key, [box.scrollTop, box.scrollLeft]));
  requestAnimationFrame(() => { const [top, left] = scroll.get(key) || [14 * ROW, 0]; box.scrollTop = top; box.scrollLeft = left; });
  if (selection) paint();
  return box;
}

/** Columns for the chosen office and roles: one per staff member, or one per field team when Field Team is selected. */
export function scheduleColumns(officeId, roles, map, date) {
  const cols = [], all = !roles.size;
  if (roles.has('field_team')) for (const t of fieldTeams(officeId)) cols.push({ label: t.name, duty: date ? teamDuty(date, t.service_team_id) : null, sub: `${fullName(t.guide_id)} + ${fullName(t.veterinarian_id)}`, team: t, ids: [t.guide_id, t.veterinarian_id], cell: (i) => { const v = teamSlot(map, t, i); return v ? { status: 'unavailable', title: v.why } : null; } });
  const people = TB.rows('hr.employee').filter((e) => e.is_active !== false && (!officeId || e.office_id === officeId) && (all || rolesOf(e.employee_id).some((r) => roles.has(r))) && (!all || rolesOf(e.employee_id).some((r) => STAFF_ROLES.some(([k]) => k === r))))
    .sort((a, b) => { const rank = (x) => STAFF_ROLES.findIndex(([k]) => rolesOf(x.employee_id).includes(k)); return rank(a) - rank(b) || a.first_name.localeCompare(b.first_name); });
  for (const e of people) cols.push({ duty: date ? personDuty(date, e.employee_id) : null, label: `${e.first_name} ${e.last_name}`, sub: STAFF_ROLES.filter(([k]) => rolesOf(e.employee_id).includes(k)).map(([, l]) => l).join(', '), ids: [e.employee_id], person: e, cell: (i) => { const v = personSlot(map, e.employee_id, i); return v ? { status: v.status, title: v.appt ? 'booked appointment' : '' } : null; } });
  return cols;
}
export function roleFilter(selected, onChange, choices = ROLE_CHOICES) {
  return h('fieldset', { class: 'rolefilter' }, h('legend', {}, 'Roles to schedule'), h('div', { class: 'checks row' }, choices.map(([k, l]) => { const c = check(l, selected.has(k), (on) => { on ? selected.add(k) : selected.delete(k); onChange(); }); c.querySelector('input').dataset.rolefilter = k; return c; })));
}

