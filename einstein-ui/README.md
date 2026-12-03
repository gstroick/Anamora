# Einstein UI (prototype)

Responsive, installable-style web UI for Anamora's Einstein operations app. Desktop uses a sidebar; phones use a bottom tab bar. All data is synthetic.

## Run
    npm install
    npm run build   # esbuild -> public/app.js
    python3 -m http.server -d public 8080

## Roles and screens
Customer care (case queue, new inquiry, Ready-for-Service gate, quote, contact log), Operations (route, inventory, evening readiness, cooler temps), Guide (visit stepper: arrive, consent signature, veterinarian, payment, custody tag), Veterinarian (clinical record sign-and-lock with addenda, controlled-substance ledger, end-of-day count), Aftercare (pipeline over 18 states, holds, advance gate), Management (KPIs, pipeline), plus a Security panel for every role.

## Input modes
- Keyboard: native inputs, Enter submits, Alt+M toggles the mic.
- Mouse and touch: 44px minimum targets, pointer-event signature pad (finger, stylus, mouse).
- Voice: Web Speech API plus a typed voice console running the same parser. Commands: go to X, new case, set LABEL to VALUE, check LABEL, next/previous field, save, clear; otherwise dictation into the focused field. Spoken numbers become digits.

## Browser support for voice
Voice dictation uses the browser's SpeechRecognition (prefixed webkitSpeechRecognition in Safari and older Chrome). It works in Chrome and Edge on desktop and Android, Safari 14.1+ on macOS and 14.5+ on iOS, Samsung Internet, and desktop Firefox 160+. It does not work in Firefox for Android or Opera Mini. Chrome and Safari may send audio to a cloud recognizer, which matters for privacy; use on-device recognition where offered. Everything else (keyboard, mouse, touch, and the typed voice console) works in any modern browser. Voice also needs HTTPS and microphone permission.

## Sales tax
`src/taxrates.js` holds the Minnesota Department of Revenue metro rate table (effective 10/1/2026 to 12/31/2026): 6.875% state, county and county-transit taxes, 0.25% metro housing, 0.75% metro transportation, and city taxes (Minneapolis, St. Paul, Edina, Bloomington, Richfield, Golden Valley, Maple Grove, Roseville, Woodbury and others). The quote card picks the jurisdiction from the service address, or the user can choose county and city, and shows a rate breakdown. Cities that span taxing areas are flagged. Refresh the table every quarter and confirm street-address rates with the DOR Sales Tax Rate Calculator. Special taxes (lodging, entertainment, restaurant) are not included. Run the rate checks with `node tests/taxrates.test.mjs`.

## Design rationale
Patterns drawn from the veterinary applications reviewed earlier: a case-queue-first home for coordinators, a field-first checklist flow for mobile visit staff, a pipeline board for custody, and a KPI strip for management. Brand purple #A643F7 is used for accents; a darker #7B2FBF carries text and buttons for 4.5:1 contrast. Status always combines color with a text label.

## Post-quantum security (prototype)
- ML-KEM-768 (FIPS 203) key encapsulation, HKDF, then an AES-256-GCM session key that seals records.
- ML-DSA-65 (FIPS 204) signs each action; a SHA3-256 hash-chained audit log stores ids only, with Verify and Simulate-tampering controls.
- Library: @noble/post-quantum.
- Limitation: in this prototype the server key pair is generated in the page. Production needs hybrid X25519MLKEM768 TLS, server keys in an HSM/KMS, device-bound keys in the secure enclave, and an independent security review.
- Placeholder: the 1 to 5 C cooler range.
