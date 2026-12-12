"""Rebuild the column tables of docs/Data-Dictionary.md from db/schema.json.
Run first, then tools/gen_table_entries.py adds the table index and entries."""
import json, collections
d = json.load(open('db/schema.json'))
pk = {(r['s'], r['t'], r['c']) for r in d['pks'] if r['s'] != 'pg_catalog'}
fk = {(r['s'], r['t'], r['c']): f"{r['rs']}.{r['rt']}" for r in d['fks']}
cols = collections.defaultdict(list)
for r in d['cols']:
    if r['s'] != 'pg_catalog': cols[(r['s'], r['t'])].append(r)
tabs = [k for k in cols if not k[1].startswith('v_')]
views = [k for k in cols if k[1].startswith('v_')]
out = ["# Einstein Data Dictionary\n",
 f"Generated from the validated schema (`db/schema.json`). Columns: name, type, null, key. Includes the {len(tabs)} tables and {len(views)} reporting views, listed with the schema as prefix.\n",
 "\n## Table index\n"]
for s in sorted({k[0] for k in cols}):
    out.append(f"\n## Schema {s}\n")
    for k in sorted(x for x in cols if x[0] == s):
        out.append(f"\n### {k[0]}.{k[1]}\n\n| Column | Type | Null | Key |\n|---|---|---|---|")
        for r in sorted(cols[k], key=lambda r: r['o']):
            key = 'PK' if (r['s'], r['t'], r['c']) in pk else ''
            f = fk.get((r['s'], r['t'], r['c']))
            if f: key = (key + ', ' if key else '') + 'FK to ' + f
            out.append(f"| {r['c']} | {r['d']} | {'no' if r['n']=='NO' else 'yes'} | {key} |")
open('docs/Data-Dictionary.md', 'w').write("\n".join(out) + "\n")
print(len(tabs), len(views))
