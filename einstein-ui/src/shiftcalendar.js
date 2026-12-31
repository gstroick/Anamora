// Day calendar for drawing shifts: one column per role (Field Team and Aftercare Coordinator also have an on-call column),
// one box per half hour from midnight to midnight. Draft shifts are { role, on_call, from, to } in half-hour box numbers, `to` exclusive.
import { h } from './util.js';
import { btn } from './ui.js';
import { SLOTS, slotText, SHIFT_ROLES, ONCALL_ROLES, roleName } from './availability.js';

export const COLUMNS = SHIFT_ROLES.flatMap(([role]) => [{ role, on_call: false }, ...(ONCALL_ROLES.includes(role) ? [{ role, on_call: true }] : [])]);
const hm = (i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
export const toBlock = (s) => ({ role: s.role, on_call: s.on_call, start: hm(s.from), end: hm(s.to) });
const columnName = (c) => `${roleName(c.role)}${c.on_call ? ' on-call' : ''}`;
export const spanText = (from, to) => `${slotText(from)} to ${to === SLOTS ? 'midnight' : slotText(to)}`;
const ROW = 22;
let scrollAt = [14 * ROW, 0]; // opens at 7:00 AM

/** shifts: the draft array, changed in place. onChange() runs after every change. */
export function shiftCalendar({ shifts, onChange }) {
  const cells = COLUMNS.map(() => []);
  // pick: a shift being drawn or resized { col, anchor, cursor, editing? }. selected: a shift chosen for deletion.
  let pick = null, selected = null, drag = null, pointer = 'mouse';
  const status = h('p', { class: 'hint shiftstatus', role: 'status' });
  const warn = h('p', { class: 'warn', role: 'alert', hidden: true });
  const finishBtn = btn('Finish shift', () => commit(), 'secondary'), deleteBtn = btn('Delete shift', () => remove(selected || (pick && pick.editing)), 'secondary'), cancelBtn = btn('Cancel', () => { pick = selected = null; paint(); }, 'ghost');
  const clearBtn = btn('Clear calendar', () => { shifts.length = 0; pick = selected = null; warn.hidden = true; paint(); onChange(); }, 'ghost');

  const inColumn = (col) => shifts.filter((s) => s.role === COLUMNS[col].role && s.on_call === COLUMNS[col].on_call);
  const shiftAt = (col, i) => inColumn(col).find((s) => i >= s.from && i < s.to);
  const range = (p) => [Math.min(p.anchor, p.cursor), Math.max(p.anchor, p.cursor) + 1];
  function paint() {
    cells.forEach((list, col) => {
      const mine = inColumn(col).filter((s) => !pick || s !== pick.editing), pending = pick && pick.col === col ? range(pick) : null;
      list.forEach((el, i) => {
        const s = mine.find((x) => i >= x.from && i < x.to), p = pending && i >= pending[0] && i < pending[1], span = p ? pending : s ? [s.from, s.to] : null;
        el.classList.toggle('in', !!s && !p); el.classList.toggle('pend', !!p); el.classList.toggle('first', !!span && i === span[0]); el.classList.toggle('last', !!span && i === span[1] - 1);
        el.classList.toggle('chosen', !!s && !p && s === selected);
        el.textContent = span && i === span[0] ? spanText(span[0], span[1]) : '';
        el.setAttribute('aria-label', `${columnName(COLUMNS[col])}, ${slotText(i)}${s ? `, shift ${spanText(s.from, s.to)}` : ''}${p ? ', being drawn' : ''}`);
      });
    });
    finishBtn.hidden = !pick; cancelBtn.hidden = !pick && !selected; deleteBtn.hidden = !selected && !(pick && pick.editing); clearBtn.disabled = !shifts.length;
    status.textContent = pick ? `${pick.editing ? 'Changing' : 'Drawing'} ${columnName(COLUMNS[pick.col])}, ${spanText(...range(pick))}. Press Enter, Shift+click another box, or choose Finish shift.`
      : selected ? `${roleName(selected.role)} ${spanText(selected.from, selected.to)} selected. Press Delete to remove it.`
        : shifts.length ? `${shifts.length} shift${shifts.length === 1 ? '' : 's'} drawn.` : 'No shifts drawn yet. Drag down a column to draw one.';
  }
  function commit() {
    if (!pick) return;
    const [from, to] = range(pick), { col, editing } = pick, clash = inColumn(col).find((s) => s !== editing && from < s.to && to > s.from);
    pick = null;
    if (clash) { warn.textContent = `Shifts cannot overlap. ${columnName(COLUMNS[col])} already has ${spanText(clash.from, clash.to)}.`; warn.hidden = false; paint(); return; }
    warn.hidden = true;
    if (editing) Object.assign(editing, { from, to }); else shifts.push({ role: COLUMNS[col].role, on_call: COLUMNS[col].on_call, from, to });
    selected = null; paint(); onChange();
  }
  function remove(s) {
    if (!s) return;
    shifts.splice(shifts.indexOf(s), 1); pick = selected = null; warn.hidden = true; paint(); onChange();
  }
  /** Start drawing at a box; on the first or last box of a shift, start changing that end. */
  function begin(col, i) {
    const s = shiftAt(col, i);
    selected = null; warn.hidden = true;
    if (!s) pick = { col, anchor: i, cursor: i };
    else if (i === s.from || i === s.to - 1) pick = { col, anchor: i === s.from ? s.to - 1 : s.from, cursor: i, editing: s };
    else { pick = null; selected = s; }
  }
  const extend = (i) => { pick.cursor = i; };
  function down(e, col, i) {
    pointer = e.pointerType;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    e.preventDefault(); cells[col][i].focus({ preventScroll: true });
    if (e.shiftKey) {
      if (pick && pick.col === col) { extend(i); drag = { col, shift: true }; }
      else { begin(col, i); if (!pick) pick = { col, anchor: i, cursor: i }; selected = null; drag = null; }
    } else {
      begin(col, i); drag = pick ? { col, moved: false } : null;
    }
    paint();
    if (drag) document.addEventListener('pointerup', up, { once: true });
  }
  function up() { const d = drag; drag = null; if (d && (d.shift || d.moved)) commit(); }
  function over(col, i) { if (!drag || !pick || col !== drag.col) return; if (i !== pick.cursor) drag.moved = true; extend(i); paint(); }
  function tap(e, col, i) { // touch and pen (mouse is handled on press, keyboard on keydown)
    if (e.detail === 0 || pointer === 'mouse') return;
    if (pick && pick.col === col) { extend(i); commit(); } else { begin(col, i); paint(); }
  }
  function keys(e) {
    const t = e.target.closest('.scell'); if (!t) return;
    const col = Number(t.dataset.col), i = Number(t.dataset.slot);
    const focus = (c, r) => { const n = cells[c]?.[r]; if (!n) return; t.tabIndex = -1; n.tabIndex = 0; n.focus(); };
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (pick) commit(); else { begin(col, i); paint(); } }
    else if (e.key === 'Escape' && (pick || selected)) { e.preventDefault(); pick = selected = null; paint(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(selected || (pick && pick.editing) || shiftAt(col, i)); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); const step = e.key === 'ArrowUp' ? -1 : 1;
      if (pick) { extend(Math.max(0, Math.min(SLOTS - 1, pick.cursor + step))); paint(); focus(pick.col, pick.cursor); } else focus(col, i + step);
    } else if (!pick && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); focus(col + (e.key === 'ArrowLeft' ? -1 : 1), i); }
  }

  const grid = h('div', { class: 'sgridc', role: 'group', 'aria-label': 'Shift hours by role', style: { gridTemplateRows: `30px 24px repeat(${SLOTS}, ${ROW}px)` } }, h('div', { class: 'scorner' }, 'Time'));
  let at = 2;
  for (const [role, label] of SHIFT_ROLES) {
    const wide = ONCALL_ROLES.includes(role) ? 2 : 1;
    grid.append(h('div', { class: 'srole', style: { gridColumn: `${at} / span ${wide}`, gridRow: '1' } }, label)); at += wide;
  }
  COLUMNS.forEach((c, col) => grid.append(h('div', { class: 'ssub', style: { gridColumn: String(col + 2), gridRow: '2' } }, c.on_call ? 'On-call' : ONCALL_ROLES.includes(c.role) ? 'Regular' : '')));
  for (let i = 0; i < SLOTS; i++) {
    grid.append(h('div', { class: 'stime', style: { gridColumn: '1', gridRow: String(i + 3) } }, slotText(i)));
    COLUMNS.forEach((c, col) => {
      const el = h('button', { type: 'button', class: `scell${c.on_call ? ' oncall' : ''}${i % 2 ? '' : ' hr'}`, 'data-col': col, 'data-slot': i, 'data-role': c.role, 'data-oncall': c.on_call ? '1' : '0', tabIndex: col === 0 && i === 16 ? 0 : -1,
        style: { gridColumn: String(col + 2), gridRow: String(i + 3) }, onPointerdown: (e) => down(e, col, i), onPointerenter: () => over(col, i), onClick: (e) => tap(e, col, i),
        onDblclick: () => remove(shiftAt(col, i)) });
      cells[col][i] = el; grid.append(el);
    });
  }
  grid.addEventListener('keydown', keys);
  const box = h('div', { class: 'sscroll' }, grid);
  box.addEventListener('scroll', () => { scrollAt = [box.scrollTop, box.scrollLeft]; });
  requestAnimationFrame(() => { [box.scrollTop, box.scrollLeft] = scrollAt; });
  paint();
  return h('div', { class: 'stack tight' }, box, warn, status, h('div', { class: 'actions' }, finishBtn, deleteBtn, cancelBtn, clearBtn));
}
