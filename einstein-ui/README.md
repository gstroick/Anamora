# Einstein UI (prototype)

Responsive, installable-style web UI for Anamora's Einstein operations app. Desktop uses a sidebar; phones use a bottom tab bar. All data is synthetic.

## Run
    npm install
    npm run build   # esbuild -> public/app.js
    npm start       # serves public/ on http://localhost:8080
    npm test        # tax rate, capture-logic and store checks

## Running it on GitHub
The UI is a static site (HTML, CSS and one bundled script), so there is no server to run. Three ways:

1. GitHub Codespaces (quickest, works on private repos): on the repository page choose Code, then Codespaces, then Create codespace on the branch. In the terminal run `cd einstein-ui && npm install && npm test && npm run build && npm start`. A port 8080 notification appears; choose Open in Browser. The forwarded address is private to you by default. The microphone needs HTTPS, which Codespaces provides.
2. GitHub Pages (a shareable web address): copy `einstein-ui/docs/einstein-ui-pages.yml` to `.github/workflows/` at the repository root, then in Settings, Pages, set Source to GitHub Actions. The workflow tests, builds and publishes `einstein-ui/public` whenever `einstein-ui/` changes on main, or on demand from the Actions tab. Pages on a private repository requires a paid GitHub plan, and a Pages site is public unless the plan supports private access. The app holds only synthetic demo data, but do not put real client data in it.
3. Locally: clone, then `cd einstein-ui && npm install && npm run build && npm start` and open http://localhost:8080. The committed `public/app.js` is already built, so you can also serve `public/` with any static server.

The install-to-home-screen and offline features need the page served over HTTPS (or localhost).

## Roles and screens
Customer care (case queue, new inquiry, Ready-for-Service gate, quote, contact log), Operations (route, inventory, evening readiness, cooler temps), Guide (visit stepper: arrive, consent signature, veterinarian, payment, custody tag), Veterinarian (clinical record sign-and-lock with addenda, controlled-substance ledger, end-of-day count), Aftercare (pipeline over 18 states, holds, advance gate), Management (KPIs, pipeline), plus a Security panel for every role.

## Input modes
- Keyboard: native inputs, Enter submits, Alt+M toggles the mic.
- Mouse and touch: 44px minimum targets, pointer-event signature pad (finger, stylus, mouse).
- Voice: Web Speech API plus a typed voice console running the same parser. Commands: go to X, new case, set LABEL to VALUE, check LABEL, next/previous field, save, clear; otherwise dictation into the focused field. Spoken numbers become digits.

## Browser support for voice
Voice dictation uses the browser's SpeechRecognition (prefixed webkitSpeechRecognition in Safari and older Chrome). It works in Chrome and Edge on desktop and Android, Safari 14.1+ on macOS and 14.5+ on iOS, Samsung Internet, and desktop Firefox 160+. It does not work in Firefox for Android or Opera Mini. Chrome and Safari may send audio to a cloud recognizer, which matters for privacy; use on-device recognition where offered. Everything else (keyboard, mouse, touch, and the typed voice console) works in any modern browser. Voice also needs HTTPS and microphone permission.

## Dark mode and install
Dark mode follows the device setting, with a header toggle. The app has a web manifest and an offline service worker, so it can be installed to a home screen and reloads without a connection. Icons are rebuilt from the logo mark at 192 and 512 pixels plus a maskable version; the supplied logo files are only 169 pixels wide, so supply a vector or larger logo for fully sharp icons.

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

## Data capture update (December 2026)

The role screens now capture the schema's data elements; see `einstein/docs/UI-Data-Capture-Matrix.md` for the table-to-role-to-screen map.

- New inquiry and Edit client and pet: split names, home and service addresses, phone numbers with identifier and Primary, communication preferences, authorized representatives, primary and referring veterinarians, species, sex, breed, weight (stored in kg), date of birth or estimated age, preferred team and urgency date and time range.
- Schedule: single day, next five days and by team, in list or table form, with date navigation, a calendar popup and an Add appointment popup.
- Records: a schema-driven screen per role for tables without a purpose-built screen. Management Data screen: SQL download and CSV import for breeds and referral veterinarians.
- Voice: say "pause" to stop dictation and "resume" to continue, or use the Pause dictation button.
- After a schema change run `node ../einstein/db/export_ui_meta.mjs` to refresh `src/schema-meta.json`.

## Shifts and the street map
No shifts are pre-defined. Operations draws hours per role in the Shifts window, then chooses the dates they apply to.

The GPS simulation draws streets and water from U.S. Census Bureau TIGER/Line 2024 files for the seven-county metro (`public/mapdata.json`, rebuilt with `python3 tools/build_map.py`, which needs `pyshp`). Vehicle routes in `src/routes.js` are OpenStreetMap driving routes (ODbL). Vehicles move at a steady 40 km/h with no traffic.
