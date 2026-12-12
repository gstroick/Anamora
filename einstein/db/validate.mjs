import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
const db = new PGlite({ extensions: { pgcrypto } });
for (const f of ['01_schema.sql','02_integrity.sql','03_seed.sql','04_comments.sql','05_reference_data.sql']) {
  if (!fs.existsSync(new URL(f, import.meta.url))) continue;
  const sql = fs.readFileSync(new URL(f, import.meta.url),'utf8');
  try { await db.exec(sql); console.log('OK', f); } catch (e) { console.log('FAIL', f, e.message, e.position); process.exit(1); }
}
const t = await db.query(`select table_schema, count(*) n from information_schema.tables where table_schema in ('ref','hr','party','casework','sched','visit','cs','custody','fin','inv','comms','platform') group by 1 order by 1`);
console.log(t.rows);
// export introspection for ERD
const cols = await db.query(`select table_schema s, table_name t, column_name c, data_type d, is_nullable n, ordinal_position o from information_schema.columns where table_schema in ('ref','hr','party','casework','sched','visit','cs','custody','fin','inv','comms','platform') order by 1,2,6`);
const fks = await db.query(`select tc.table_schema s, tc.table_name t, kcu.column_name c, ccu.table_schema rs, ccu.table_name rt, ccu.column_name rc from information_schema.table_constraints tc join information_schema.key_column_usage kcu on tc.constraint_name=kcu.constraint_name and tc.table_schema=kcu.table_schema join information_schema.constraint_column_usage ccu on ccu.constraint_name=tc.constraint_name and ccu.constraint_schema=tc.constraint_schema where tc.constraint_type='FOREIGN KEY'`);
const pks = await db.query(`select tc.table_schema s, tc.table_name t, kcu.column_name c from information_schema.table_constraints tc join information_schema.key_column_usage kcu on tc.constraint_name=kcu.constraint_name and tc.table_schema=kcu.table_schema where tc.constraint_type='PRIMARY KEY'`);
fs.writeFileSync(new URL('schema.json', import.meta.url), JSON.stringify({cols:cols.rows,fks:fks.rows,pks:pks.rows},null,1));
