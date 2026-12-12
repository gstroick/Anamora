// Verbal entry. Uses the browser Speech Recognition API when present; a typed "voice console" runs the same parser everywhere.
// Commands: "go to <screen>", "new case", "save", "next field", "previous field", "clear",
//           "set <field label> to <value>", "check <label>", "uncheck <label>"; anything else is dictated into the focused field.
// "pause" (or "stop dictation") ignores speech until "resume" (or "continue"); dictation resumes in the same field at the end of its text.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const voiceSupported = !!SR;
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** Convert spoken numbers ("fourteen point five") to digits. Leaves other words unchanged. */
export function spokenNumbers(s) {
  const w = s.toLowerCase().split(/\s+/), out = [];
  for (let i = 0; i < w.length; i++) {
    let t = w[i];
    if (t in TENS || t in ONES) {
      let n = t in TENS ? TENS[t] : ONES[t];
      if (t in TENS && ONES[w[i + 1]] >= 1 && ONES[w[i + 1]] <= 9) { n += ONES[w[i + 1]]; i++; }
      let str = String(n);
      if (w[i + 1] === 'point') { let d = ''; let j = i + 2; while (w[j] in ONES && ONES[w[j]] < 10) { d += ONES[w[j]]; j++; } if (d) { str += '.' + d; i = j - 1; } }
      out.push(str);
    } else out.push(t);
  }
  return out.join(' ');
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const SCOPE = ['.modal', '#view'];
const fields = () => Array.from(document.querySelectorAll(SCOPE.map((p) => `${p} input:not([type=hidden]):not([type=file]), ${p} select, ${p} textarea`).join(', '))).filter((e) => !e.disabled && e.offsetParent);
const labelOf = (el) => norm((el.labels && el.labels[0] ? el.labels[0].textContent : el.getAttribute('aria-label')) || '');
function setValue(el, val) {
  if (el.tagName === 'SELECT') {
    const o = Array.from(el.options).find((o) => norm(o.textContent).includes(norm(val)) || norm(val).includes(norm(o.textContent)) && o.value);
    if (!o) return false; el.value = o.value;
  } else if (el.type === 'checkbox') el.checked = /^(yes|on|true|check)/.test(val);
  else el.value = val;
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true;
}

const isText = (a) => a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(a.type)));
let lastField = null;   // the last data field the user touched; the voice panel buttons take focus away from it
document.addEventListener('focusin', (e) => { const t = e.target; if (isText(t) && t.closest('#view, .modal') && !t.closest('#vpanel')) lastField = t; });
function insertText(a, val) {
  if (a.type === 'number') { a.value = val; return; }
  const s = typeof a.selectionStart === 'number' && document.activeElement === a ? a.selectionStart : a.value.length, e = typeof a.selectionEnd === 'number' && document.activeElement === a ? a.selectionEnd : a.value.length;
  const before = a.value.slice(0, s), after = a.value.slice(e), sp = before && !/\s$/.test(before) ? ' ' : '';
  a.value = before + sp + val + after; const pos = (before + sp + val).length; try { a.setSelectionRange(pos, pos); } catch {}
}

export function createVoice({ navigate, screens, onState }) {
  let rec = null, listening = false, last = null, paused = false;
  function pause() { paused = true; onState({ paused: true, msg: 'Paused. Say "resume" or press Resume to continue where you left off.', ok: true }); }
  function resume() {
    paused = false; const f = lastField && document.contains(lastField) ? lastField : null;
    if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch {} }
    onState({ paused: false, msg: f ? `Resumed in ${labelOf(f) || 'the last field'}` : 'Resumed. Tap a field to dictate.', ok: true });
  }
  const say = (msg, ok = true) => onState({ msg, ok });
  function run(raw) {
    const text = norm(raw); if (!text) return;
    let m;
    if (/^(resume|resume dictation|continue|continue dictation|keep going)$/.test(text)) { if (paused) return resume(); }
    if (paused) return say('Paused. Say "resume" to continue.', false);
    if (/^(pause|pause dictation|stop dictation|hold on|wait)$/.test(text)) return pause();
    if ((m = text.match(/^(go to|open|show) (.+)$/))) {
      const t = m[2], hit = screens.find((s) => norm(s.label).includes(t) || t.includes(norm(s.label)) || (s.alias || []).some((a) => t.includes(a)));
      if (hit) { navigate(hit.id); return say(`Opened ${hit.label}`); } return say(`No screen named "${t}"`, false);
    }
    if (/^new (case|inquiry)/.test(text)) { navigate('new'); return say('Opened new inquiry'); }
    if (/^(save|submit|confirm|done)$/.test(text)) { const b = document.querySelector('#view [data-primary]'); if (b) { b.click(); return say('Saved'); } return say('Nothing to save here', false); }
    if (/^(next|next field)$/.test(text) || /^(previous|back|previous field)$/.test(text)) {
      const f = fields(), i = f.indexOf(document.activeElement), j = /^next/.test(text) ? i + 1 : i - 1; const el = f[Math.max(0, Math.min(f.length - 1, j))];
      if (el) { el.focus(); return say('Field: ' + (labelOf(el) || 'field')); } return say('No field', false);
    }
    if (text === 'clear') { const a = document.activeElement; if (a && 'value' in a) { setValue(a, ''); return say('Cleared'); } return say('No field focused', false); }
    if ((m = raw.match(/^\s*(check|uncheck|tick|untick)\s+(.+)$/i))) {
      const want = norm(m[2]); const el = fields().find((e) => e.type === 'checkbox' && labelOf(e).includes(want));
      if (el) { if (el.checked !== /^(check|tick)/i.test(m[1])) el.click(); return say(`${/^un/i.test(m[1]) ? 'Unchecked' : 'Checked'} ${labelOf(el)}`); } return say(`No checkbox "${want}"`, false);
    }
    if ((m = raw.match(/^\s*set\s+(.+?)\s+to\s+(.+)$/i))) {
      const want = norm(m[1]); const el = fields().find((e) => labelOf(e).includes(want));
      if (!el) return say(`No field "${want}"`, false);
      const val = el.type === 'number' || el.inputMode === 'decimal' ? spokenNumbers(m[2]).replace(/[^0-9.\-]/g, '') : m[2].trim();
      return setValue(el, val) ? say(`${labelOf(el)}: ${val}`) : say(`"${val}" is not an option for ${labelOf(el)}`, false);
    }
    let a = document.activeElement; if (!isText(a) || a.closest('#vpanel')) a = lastField && document.contains(lastField) ? lastField : null;   // dictation
    if (isText(a)) {
      const val = a.type === 'number' ? spokenNumbers(raw).replace(/[^0-9.\-]/g, '') : raw.trim();
      insertText(a, val); a.dispatchEvent(new Event('input', { bubbles: true })); return say('Dictated: ' + val);
    }
    say('Tap a field first to dictate, or say "set <field> to <value>"', false);
  }
  function start() {
    if (!SR) return say('Speech recognition is not available in this browser. Use the typed console below.', false);
    rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (ev) => { for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) { last = r[0].transcript; onState({ heard: last, msg: 'Heard: ' + last, ok: true }); run(last); } else onState({ interim: r[0].transcript }); } };
    rec.onend = () => { if (listening) { try { rec.start(); } catch {} } else onState({ listening: false }); };
    rec.onerror = (e) => { if (e.error !== 'no-speech') { say('Microphone: ' + e.error, false); listening = false; onState({ listening: false }); } };
    listening = true; rec.start(); onState({ listening: true }); say('Listening');
  }
  function stop() { listening = false; paused = false; onState({ paused: false }); try { rec && rec.stop(); } catch {} onState({ listening: false }); }
  return { run, start, stop, pause, resume, togglePause() { paused ? resume() : pause(); }, get paused() { return paused; }, toggle() { listening ? stop() : start(); }, get listening() { return listening; } };
}
