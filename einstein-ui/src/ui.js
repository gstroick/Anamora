// Shared UI components. Every input has a visible label (also used by voice commands) and 44px+ touch targets.
import { h, icon, pretty } from './util.js';
let uid = 0;
export function field({ label, name, type = 'text', value = '', options, hint, required, rows, inputmode, step, min, placeholder, mic = true, onInput, full }) {
  const id = `f${++uid}`; let ctl;
  if (options) ctl = h('select', { id, name, onChange: onInput }, options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, pretty(o)]; return h('option', { value: v, selected: String(v) === String(value) }, l); }));
  else if (rows) ctl = h('textarea', { id, name, rows, placeholder, onInput }, value);
  else ctl = h('input', { id, name, type, value, inputmode, step, min, placeholder, required, onInput });
  const canMic = mic && !options && type !== 'checkbox' && type !== 'number';
  return h('div', { class: 'field' + (full ? ' full' : '') }, h('label', { for: id }, label, required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null),
    h('div', { class: 'ctl' }, ctl, canMic ? h('button', { type: 'button', class: 'dict', 'aria-label': `Dictate ${label}`, title: 'Dictate', onClick: () => { ctl.focus(); document.dispatchEvent(new CustomEvent('einstein:dictate')); } }, icon('mic', 18)) : null),
    hint ? h('p', { class: 'hint' }, hint) : null);
}
export const check = (label, checked, onChange, disabled) => { const id = `c${++uid}`; return h('div', { class: 'check' }, h('input', { id, type: 'checkbox', checked, disabled, onChange: (e) => onChange(e.target.checked) }), h('label', { for: id }, label)); };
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
export function stepper(steps, cur) { return h('ol', { class: 'stepper' }, steps.map((s, i) => h('li', { class: i < cur ? 'done' : i === cur ? 'now' : '', 'aria-current': i === cur ? 'step' : null }, h('span', {}, i < cur ? '✓' : i + 1), s))); }
