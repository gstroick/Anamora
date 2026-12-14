// Post-quantum security layer (NIST FIPS 203 ML-KEM, FIPS 204 ML-DSA) plus AES-256-GCM and SHA3-256.
//  - ML-KEM-768  : key encapsulation. Client and server derive a shared secret; HKDF turns it into an AES-256-GCM key.
//  - ML-DSA-65   : digital signatures on clinical, consent, custody and controlled-substance actions.
//  - AES-256-GCM : encrypts records at rest on the device and in sync payloads (quantum-resistant at 256-bit key size).
//  - SHA3-256    : hash-chained audit log; any edit breaks the chain.
// PROTOTYPE NOTE: the "server" key pair is generated in the page so the handshake can be demonstrated offline.
// In production the server key lives in an HSM/KMS, user signing keys live in the device secure enclave, and
// transport uses hybrid X25519MLKEM768 TLS. No patient data is placed in audit entries (ids only).
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha3_256 } from '@noble/hashes/sha3.js';
import { hex } from './util.js';

const enc = new TextEncoder(), dec = new TextDecoder();
export const sec = { ready: false, info: null, chain: [], aes: null, user: null };

async function hkdf(secret, info) {
  const k = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('einstein-v1'), info: enc.encode(info) }, k,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Run the quantum-safe handshake. Returns timing and size facts for display. Data format: see sec.info. */
export async function startSession(userLabel) {
  const t0 = performance.now();
  const server = ml_kem768.keygen();                                   // server public/secret key (demo: in-page)
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(server.publicKey);   // client side
  const serverSecret = ml_kem768.decapsulate(cipherText, server.secretKey);       // server side
  const same = hex(sharedSecret, 32) === hex(serverSecret, 32);
  sec.aes = await hkdf(sharedSecret, 'session');
  const id = ml_dsa65.keygen();                                         // user signing identity
  sec.user = { label: userLabel, pk: id.publicKey, sk: id.secretKey };
  sec.chain = []; sec.ready = true;
  const fp = hex(sha3_256(sharedSecret), 6);
  sec.info = { kem: 'ML-KEM-768', dsa: 'ML-DSA-65', cipher: 'AES-256-GCM', hash: 'SHA3-256', kemPk: server.publicKey.length,
    kemCt: cipherText.length, dsaPk: id.publicKey.length, dsaSig: 3309, fingerprint: fp, secretsMatch: same, ms: Math.round(performance.now() - t0), started: Date.now() };
  await record('session_start', 'session');
  return sec.info;
}

/** Encrypt an object for local storage or sync. Output: {iv: hex, ct: hex}. */
export async function seal(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sec.aes, enc.encode(JSON.stringify(obj))));
  return { iv: hex(iv, 12), ct: hex(ct, ct.length) };
}
const unhex = (s) => Uint8Array.from(s.match(/../g).map((b) => parseInt(b, 16)));
export async function open(sealed) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(sealed.iv) }, sec.aes, unhex(sealed.ct));
  return JSON.parse(dec.decode(pt));
}

/** Sign an action and append it to the hash-chained audit log. `ref` is an id, never PHI. */
export async function record(action, ref, payload = {}) {
  if (!sec.ready) return null;
  const ts = new Date().toISOString();
  const body = `${sec.user.label}|${action}|${ref}|${ts}|${hex(sha3_256(enc.encode(JSON.stringify(payload))), 16)}`;
  const msg = enc.encode(body);
  const sig = ml_dsa65.sign(msg, sec.user.sk);
  const prev = sec.chain.length ? sec.chain[sec.chain.length - 1].hash : '00'.repeat(32);
  const hash = hex(sha3_256(enc.encode(prev + body + hex(sig, 32))), 32);
  const entry = { n: sec.chain.length + 1, ts, actor: sec.user.label, action, ref, body, sig, prev, hash, verified: true };
  sec.chain.push(entry);
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('einstein:audit', { detail: entry }));
  return entry;
}

/** Re-verify every signature and the chain links. Returns {ok, bad: first failing entry number or null}. */
export function verifyAll() {
  let prev = '00'.repeat(32);
  for (const e of sec.chain) {
    const sigOk = ml_dsa65.verify(e.sig, enc.encode(e.body), sec.user.pk);
    const hashOk = hex(sha3_256(enc.encode(prev + e.body + hex(e.sig, 32))), 32) === e.hash && e.prev === prev;
    e.verified = sigOk && hashOk;
    if (!e.verified) return { ok: false, bad: e.n };
    prev = e.hash;
  }
  return { ok: true, bad: null };
}
/** Demo helper: tamper with one entry to show detection. */
export function tamper() { if (sec.chain.length > 1) sec.chain[1].body += ' (edited)'; }
