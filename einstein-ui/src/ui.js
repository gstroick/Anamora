// Shared UI components. Every input has a visible label (also used by voice commands) and 44px+ touch targets.
import { h, icon, pretty } from './util.js';
import { CHECKS } from './intake-logic.js';
let uid = 0;
export function field({ label, name, type = 'text', value = '', options, hint, required, rows, inputmode, step, min, placeholder, mic = true, onInput, full, chars }) {
  const id = `f${++uid}`; let ctl;
  if (options) ctl = h('select', { id, name, onChange: onInput }, options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, pretty(o)]; return h('option', { value: v, selected: String(v) === String(value) }, l); }));
  else if (rows) ctl = h('textarea', { id, name, rows, placeholder, onInput }, value);
  else ctl = h('input', { id, name, type, value, inputmode, step, min, placeholder, required, onInput });
  const canMic = mic && !options && type !== 'checkbox' && type !== 'number';
  const w = chars ? `calc(${chars}ch + ${(options ? 48 : 28) + (canMic ? 44 : 0)}px)` : null;
  return h('div', { class: 'field' + (full ? ' full' : '') + (chars ? ' sized' : ''), style: w ? { width: `min(100%, ${w})` } : null }, h('label', { for: id }, label, required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null),
    h('div', { class: 'ctl' }, ctl, canMic ? h('button', { type: 'button', class: 'dict', 'aria-label': `Dictate ${label}`, title: 'Dictate', onClick: () => { ctl.focus(); document.dispatchEvent(new CustomEvent('einstein:dictate')); } }, icon('mic', 18)) : null),
    hint ? h('p', { class: 'hint' }, hint) : null);
}
export const check = (label, checked, onChange, disabled) => { const id = `c${++uid}`; return h('div', { class: 'check' }, h('input', { id, type: 'checkbox', checked, disabled, onChange: (e) => onChange(e.target.checked) }), h('label', { for: id }, label)); };
/** Show a data-entry warning under a field as soon as the value is entered, for every field inside `root`. */
export function liveWarnings(root) {
  const kind = (t) => (t.type === 'tel' ? 'phone' : t.type === 'email' ? 'email' : /(_zip|^zip|zip5)$/.test(t.name || '') ? 'zip' : /(_state|^state|state_code)$/.test(t.name || '') ? 'state' : t.dataset && t.dataset.check);
  root.addEventListener('change', (e) => {
    const t = e.target; if (!t.matches || !t.matches('input:not([type=checkbox]):not([type=radio]),textarea')) return;
    const k = kind(t); setWarning(t, CHECKS.card(t.value) || (k && CHECKS[k] ? CHECKS[k](t.value) : ''));
  });
}
export function setWarning(control, message) {
  const host = control.closest('.field'); if (!host) return;
  let w = host.querySelector(':scope > .warn');
  if (!message) { if (w) w.remove(); control.removeAttribute('aria-invalid'); return; }
  if (!w) { w = h('p', { class: 'warn', role: 'alert' }); host.append(w); }
  w.textContent = message; control.setAttribute('aria-invalid', 'true');
}
export const chip = (text, kind = '') => h('span', { class: 'chip ' + kind }, text);
export const btn = (text, onClick, kind = 'secondary', extra = {}) => h('button', { type: 'button', class: 'btn ' + kind, onClick, ...extra }, text);
export const card = (title, body, actions) => h('section', { class: 'card' }, title ? h('header', {}, h('h3', {}, title), actions || null) : null, body);
export const kv = (k, v) => h('div', { class: 'kv' }, h('span', {}, k), h('strong', {}, v));
export const empty = (t) => h('p', { class: 'empty' }, t);
export function form(fields, submitLabel, onSubmit) {
  const f = h('form', { class: 'grid', noValidate: true, onSubmit: async (e) => { e.preventDefault(); const bad = Array.from(f.querySelectorAll('[required]')).find((x) => !x.value.trim()); if (bad) { bad.focus(); bad.classList.add('invalid'); return; } const data = Object.fromEntries(new FormData(f)); await onSubmit(data, f); } }, fields,
    h('div', { class: 'actions full' }, h('button', { class: 'btn primary', type: 'submit', 'data-primary': '' }, submitLabel)));
  return f;
}
/** Modal dialog. Returns { close }. Escape and the backdrop close it; focus returns to the opener. */
export function modal(title, body, { wide = false, onClose } = {}) {
  const opener = document.activeElement; let ov;
  const close = () => { ov.remove(); document.removeEventListener('keydown', esc, true); if (opener && opener.focus) opener.focus(); if (onClose) onClose(); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ov = h('div', { class: 'modal-ov', onClick: (e) => { if (e.target === ov) close(); } },
    h('section', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'btn ghost', 'aria-label': 'Close', onClick: close }, icon('close', 20))), h('div', { class: 'modal-body' }, body)));
  document.addEventListener('keydown', esc, true); document.body.append(ov);
  const first = ov.querySelector('input,select,textarea,button.btn'); if (first) setTimeout(() => first.focus(), 0);
  return { close };
}
/** Radio group. options: [[value,label]]. Returns { el, get }. */
export function radios(name, label, options, value) {
  const el = h('fieldset', { class: 'radios' }, h('legend', {}, label), options.map(([v, l]) => { const id = `r${++uid}`; return h('span', { class: 'radio' }, h('input', { type: 'radio', name, id, value: v, checked: v === value }), h('label', { for: id }, l)); }));
  return { el, get: () => (el.querySelector('input:checked') || {}).value || null, set: (v) => el.querySelectorAll('input').forEach((i) => (i.checked = i.value === v)) };
}
export function stepper(steps, cur) { return h('ol', { class: 'stepper' }, steps.map((s, i) => h('li', { class: i < cur ? 'done' : i === cur ? 'now' : '', 'aria-current': i === cur ? 'step' : null }, h('span', {}, i < cur ? '✓' : i + 1), s))); }
