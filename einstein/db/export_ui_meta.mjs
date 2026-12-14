// Exports column metadata (type, nullability, defaults, enum/CHECK lists, foreign keys) so the UI forms mirror the schema exactly.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
const db = new PGlite({ extensions: { pgcrypto } });
for (const f of ['01_schema.sql','02_integrity.sql','03_seed.sql','04_comments.sql']) await db.exec(fs.readFileSync(new URL(f, import.meta.url),'utf8'));
const S = `('ref','hr','party','casework','sched','visit','cs','custody','fin','inv','comms','platform')`;
const cols = (await db.query(`select c.table_schema s, c.table_name t, c.column_name c, c.data_type d, c.udt_name u, c.is_nullable n, c.column_default df, c.is_generated g, c.ordinal_position o
  from information_schema.columns c join information_schema.tables t on t.table_schema=c.table_schema and t.table_name=c.table_name and t.table_type='BASE TABLE'
  where c.table_schema in ${S} order by 1,2,9`)).rows;
const enums = (await db.query(`select n.nspname s, t.typname t, array_agg(e.enumlabel order by e.enumsortorder) v from pg_type t join pg_enum e on e.enumtypid=t.oid join pg_namespace n on n.oid=t.typnamespace group by 1,2`)).rows;
const checks = (await db.query(`select n.nspname s, c.relname t, pg_get_constraintdef(k.oid) def from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where k.contype='c' and n.nspname in ${S}`)).rows;
const fks = (await db.query(`select n.nspname s, c.relname t, a.attname col, rn.nspname rs, rc.relname rt, ra.attname rcol from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace join pg_class rc on rc.oid=k.confrelid join pg_namespace rn on rn.oid=rc.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum=k.conkey[1] join pg_attribute ra on ra.attrelid=rc.oid and ra.attnum=k.confkey[1] where k.contype='f' and array_length(k.conkey,1)=1`)).rows;
const pks = (await db.query(`select n.nspname s, c.relname t, array_agg(a.attname order by a.attnum) cols from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum=any(k.conkey) where k.contype='p' and n.nspname in ${S} group by 1,2`)).rows;
const enumMap = Object.fromEntries(enums.map(e => [`${e.s}.${e.t}`, e.v]));
const out = {};
for (const c of cols) {
  const key = `${c.s}.${c.t}`; (out[key] ??= { columns: {}, pk: [] });
  const info = { type: c.u, nullable: c.n === 'YES', hasDefault: c.df != null || c.g === 'ALWAYS' };
  if (c.g === 'ALWAYS') info.generated = true;
  const en = enumMap[`${c.s}.${c.u}`]; if (en) info.enum = en;
  const ck = checks.filter((k) => k.s === c.s && k.t === c.t).map((k) => k.def).find((d) => d.includes(`(${c.c} = ANY (ARRAY[`) && !/ AND | OR /.test(d.replace(/\(\(.*ARRAY\[[^\]]*\]\)[^)]*\)\)$/, '')));
  if (ck) { const vals = [...ck.matchAll(/'([^']+)'::text/g)].map((m) => m[1]); if (vals.length) info.in = vals; }
  out[key].columns[c.c] = info;
}
for (const f of fks) if (out[`${f.s}.${f.t}`]) out[`${f.s}.${f.t}`].columns[f.col].fk = `${f.rs}.${f.rt}.${f.rcol}`;
for (const p of pks) if (out[`${p.s}.${p.t}`]) out[`${p.s}.${p.t}`].pk = (Array.isArray(p.cols)?p.cols:String(p.cols).replace(/[{}]/g,'').split(','));
fs.writeFileSync(new URL('../../einstein-ui/src/schema-meta.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, 'tables exported');
