// Loads the UI's synthetic data (exactly as the screens write it) into the real schema to prove every row satisfies the constraints.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
import { seedAll } from '../../einstein-ui/src/seed.js';
import * as tables from '../../einstein-ui/src/tables.js';
let simulate; try { ({ simulate } = await import('../../einstein-ui/tests/simulate.mjs')); } catch { /* optional */ }
seedAll(); if (simulate) await simulate();
const db = new PGlite({ extensions: { pgcrypto } });
for (const f of ['01_schema.sql', '02_integrity.sql']) await db.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const sql = tables.exportSql();
try { await db.exec(sql); } catch (e) { console.log('FAIL load', e.message); const m = /position (\d+)/.exec(e.message); process.exit(1); }
const n = (await db.query(`select (select count(*) from party.client)::int c,(select count(*) from sched.appointment)::int a,(select count(*) from casework.case_file)::int k`)).rows[0];
console.log('PASS UI data loads into the schema:', JSON.stringify(n), 'rows exported:', Object.values(tables.counts()).reduce((a, b) => a + b, 0));
const bad = (await db.query(`select count(*)::int n from party.client c where not exists (select 1 from party.client_phone p where p.client_id=c.client_id and p.is_primary)`)).rows[0].n;
if (bad) { console.log('FAIL clients without a primary phone:', bad); process.exit(1); }
console.log('PASS every client has a primary phone');
