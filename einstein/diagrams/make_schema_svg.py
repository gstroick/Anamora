"""Render diagrams/Einstein-Database-Schema.svg from db/schema.json. Run from the einstein/ folder. Output is one scrollable page."""
import json, collections, html
d=json.load(open('db/schema.json'))
pk={(r['s'],r['t'],r['c']) for r in d['pks']}
pkt={(r['s'],r['t']) for r in d['pks']}
fk={}
for r in d['fks']: fk.setdefault((r['s'],r['t'],r['c']),[]).append((r['rs'],r['rt']))
T=collections.OrderedDict()
for r in d['cols']:
    if (r['s'],r['t']) in pkt: T.setdefault((r['s'],r['t']),[]).append(r)
ORDER=['ref','hr','party','casework','sched','visit','cs','custody','fin','inv','comms','platform']
COL={"ref":"#3b6fb6","hr":"#7e57c2","party":"#2e8b57","casework":"#e08a1e","sched":"#00897b","visit":"#d81b60","cs":"#c62828","custody":"#8e24aa","fin":"#b59b00","inv":"#43a047","comms":"#0288d1","platform":"#546e7a"}
TIT={"ref":"Reference and jurisdictions","hr":"Human resources","party":"Parties","casework":"Case file and intake","sched":"Scheduling and routing","visit":"Visit and medical record","cs":"Controlled substances and temperature","custody":"Chain of custody and aftercare","fin":"Pricing, payments, refunds","inv":"Inventory and procurement","comms":"Communications and surveys","platform":"Platform, audit, integration"}
def sh(t): return (t.replace("timestamp with time zone","timestamptz").replace("character varying","varchar").replace("double precision","float8").replace("USER-DEFINED","enum").replace("timestamp without time zone","timestamp").replace("ARRAY","array"))
def esc(s): return html.escape(str(s))
BW=400; RH=15; HH=24; GAP=26; SUBGAP=90; PADX=24; PADT=44
out=[]; 
# layout panels
panels={}
for s in ORDER:
    tl=[k for k in T if k[0]==s]
    nsub=1 if len(tl)<=4 else 2
    subs=[[] for _ in range(nsub)]; hs=[0]*nsub; pos={}
    for k in sorted(tl,key=lambda k:-len(T[k])):
        i=hs.index(min(hs)); h=HH+RH*len(T[k])+6
        pos[k]=(i,hs[i],h); hs[i]+=h+GAP
    pw=PADX*2+nsub*BW+(nsub-1)*SUBGAP; ph=PADT+max(hs)+6
    panels[s]=dict(tl=tl,nsub=nsub,pos=pos,w=pw,h=ph)
# masonry: 3 columns
NC=3; colh=[0]*NC; colx=[0]*NC; place={}
# widths: all panels up to max width
maxw=max(p['w'] for p in panels.values())
HEAD=330
for s in sorted(ORDER,key=lambda s:-panels[s]['h']):
    i=colh.index(min(colh)); place[s]=(40+i*(maxw+40),HEAD+colh[i]); colh[i]+=panels[s]['h']+40
W=40+NC*(maxw+40); H=HEAD+max(colh)+60
abs_pos={}
body=[]
lines=[]
for s in ORDER:
    px,py=place[s]; p=panels[s]; c=COL[s]
    body.append(f'<rect x="{px}" y="{py}" width="{maxw}" height="{p["h"]}" rx="10" fill="{c}" fill-opacity="0.07" stroke="{c}" stroke-width="1.5"/>')
    body.append(f'<rect x="{px}" y="{py}" width="{maxw}" height="34" rx="10" fill="{c}"/>')
    body.append(f'<text x="{px+14}" y="{py+23}" class="ph">{esc(s)} · {esc(TIT[s])}  ({len(p["tl"])} tables)</text>')
    ox=px+(maxw-p['w'])/2+PADX
    for k,(i,y,h) in p['pos'].items():
        x=ox+i*(BW+SUBGAP); yy=py+PADT+y
        abs_pos[k]=(x,yy,h,i)
for k,(x,y,h,i) in abs_pos.items():
    s=k[0]; c=COL[s]; cols=T[k]
    g=[f'<g id="t-{k[0]}-{k[1]}"><rect x="{x}" y="{y}" width="{BW}" height="{h}" rx="5" fill="#fff" stroke="{c}" stroke-width="1.2"/>',
       f'<rect x="{x}" y="{y}" width="{BW}" height="{HH}" rx="5" fill="{c}" fill-opacity="0.22" stroke="{c}" stroke-width="1.2"/>',
       f'<text x="{x+8}" y="{y+16}" class="th">{esc(k[1])}</text>']
    for j,r in enumerate(cols):
        ry=y+HH+RH*j+11; key=(k[0],k[1],r['c'])
        tag=""; cls="cn"
        if key in pk: g.append(f'<text x="{x+6}" y="{ry}" class="pk">PK</text>')
        if key in fk:
            tg=fk[key][0]; ext=tg[0]!=k[0]
            label=("→ "+(tg[0]+"." if ext else "")+tg[1]); 
            if len(fk[key])>1: label+=" +"
            label=label[:19]
            g.append(f'<text x="{x+BW-6}" y="{ry}" text-anchor="end" class="{"fx" if ext else "fi"}">{esc(label)}</text>')
            if key not in pk: g.append(f'<text x="{x+6}" y="{ry}" class="fkm">FK</text>')
        nm=r['c']+("" if r['n']=="YES" else "")
        g.append(f'<text x="{x+28}" y="{ry}" class="cn">{esc(nm[:25])}{"" if r["n"]=="YES" else "*"}</text>')
        g.append(f'<text x="{x+212}" y="{ry}" class="ct">{esc(sh(r["d"])[:11])}</text>')
        # ext FK marker
    g.append('</g>'); body.append("".join(g))
    
# intra-schema lines
seen=set(); n_intra=0; n_ext=0
for (s,t,cn),tg in fk.items():
    for (rs,rt) in tg:
        if rs!=s: n_ext+=1; continue
        if (s,t) not in abs_pos or (rs,rt) not in abs_pos: continue
        n_intra+=1
        x1,y1,h1,i1=abs_pos[(s,t)]; x2,y2,h2,i2=abs_pos[(rs,rt)]
        idx=[r['c'] for r in T[(s,t)]].index(cn); ay=y1+HH+RH*idx+8
        by=y2+HH/2
        c=COL[s]
        if (s,t)==(rs,rt):
            lines.append(f'<path d="M{x1+BW} {ay} C{x1+BW+40} {ay} {x1+BW+40} {y1+12} {x1+BW} {y1+12}" fill="none" stroke="{c}" stroke-width="1.1" marker-end="url(#a)"/>'); continue
        if i1==i2:
            xa=x1; xb=x2; off=-34
            lines.append(f'<path d="M{xa} {ay} C{xa+off} {ay} {xb+off} {by} {xb} {by}" fill="none" stroke="{c}" stroke-width="1.1" stroke-opacity="0.75" marker-end="url(#a)"/>')
        else:
            if i1<i2: xa=x1+BW; xb=x2; mid=(xa+xb)/2
            else: xa=x1; xb=x2+BW; mid=(xa+xb)/2
            lines.append(f'<path d="M{xa} {ay} C{mid} {ay} {mid} {by} {xb} {by}" fill="none" stroke="{c}" stroke-width="1.1" stroke-opacity="0.75" marker-end="url(#a)"/>')
# matrix of cross-schema deps
M=collections.Counter()
for (s,t,cn),tg in fk.items():
    for rs,rt in tg:
        if rs!=s: M[(s,rs)]+=1
mx=[]; mx0=40; my0=118; cw=62; chh=22
mx.append(f'<text x="{mx0}" y="{my0-30}" class="sub">Cross-schema foreign keys: row schema references column schema (count). Every cross-schema key is also labelled on its column.</text>')
for j,b in enumerate(ORDER):
    mx.append(f'<text x="{mx0+80+j*cw+cw/2}" y="{my0-6}" text-anchor="middle" class="mh" fill="{COL[b]}">{b}</text>')
for i,a in enumerate(ORDER):
    yy=my0+i*0+ (i+0)*chh
    mx.append(f'<text x="{mx0+72}" y="{yy+15}" text-anchor="end" class="mh" fill="{COL[a]}">{a}</text>')
    for j,b in enumerate(ORDER):
        v=M.get((a,b),0)
        if v:
            op=min(0.15+v*0.06,0.9)
            mx.append(f'<rect x="{mx0+80+j*cw+2}" y="{yy+2}" width="{cw-4}" height="{chh-4}" rx="3" fill="{COL[b]}" fill-opacity="{op}"/><text x="{mx0+80+j*cw+cw/2}" y="{yy+15}" text-anchor="middle" class="mv">{v}</text>')
        elif a==b: mx.append(f'<rect x="{mx0+80+j*cw+2}" y="{yy+2}" width="{cw-4}" height="{chh-4}" rx="3" fill="#eee"/>')
# matrix needs 12 rows*22=264 -> HEAD must fit: my0+264=382
HEAD2=my0+12*chh+30
shift=HEAD2-HEAD
total_tab=len(abs_pos); total_cols=sum(len(v) for v in T.values())
legend=f'''<g transform="translate({mx0+80+12*cw+50},{my0-6})">
<text class="sub" y="0">How to read</text>
<text x="0" y="22" class="pk">PK</text><text x="26" y="22" class="cn">primary key column</text>
<text x="0" y="42" class="fkm">FK</text><text x="26" y="42" class="cn">foreign key column (not part of the PK)</text>
<text x="0" y="62" class="cn">name*</text><text x="60" y="62" class="cn">column is NOT NULL</text>
<text x="0" y="82" class="fi">→ table</text><text x="70" y="82" class="cn">references a table in the same schema (curve drawn)</text>
<text x="0" y="102" class="fx">→ schema.table</text><text x="100" y="102" class="cn">references a table in another schema</text>
<text x="0" y="122" class="cn">+ after a target means the column has more than one FK target</text>
<text x="0" y="148" class="cn">Source: db/01_schema.sql, validated in PostgreSQL (pglite); introspected from db/schema.json</text>
</g>'''
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H+shift}" viewBox="0 0 {W} {H+shift}" font-family="Arial, Helvetica, sans-serif">
<style>.ph{{font:bold 15px Arial;fill:#fff}}.th{{font:bold 12px Arial;fill:#1f2933}}.cn{{font:11px Consolas,Menlo,monospace;fill:#222}}.ct{{font:10px Consolas,Menlo,monospace;fill:#6b7280}}.pk{{font:bold 9px Arial;fill:#b45309}}.fkm{{font:bold 9px Arial;fill:#2563eb}}.fi{{font:10px Arial;fill:#2563eb}}.fx{{font:10px Arial;fill:#c2410c}}.sub{{font:12px Arial;fill:#444}}.mh{{font:bold 11px Arial}}.mv{{font:bold 11px Arial;fill:#111}}.title{{font:bold 28px Arial;fill:#2d1b4e}}</style>
<defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#555"/></marker></defs>
<rect width="100%" height="100%" fill="#fafafa"/>
<text x="40" y="44" class="title">Einstein database schema — {len(T)} tables, {total_cols} columns, {len(d["fks"])} foreign keys, 12 schemas</text>
<text x="40" y="68" class="sub">Anamora in-home euthanasia and aftercare operations (PostgreSQL 15+). One page: scroll to review. Zoom the browser to read details. Synthetic data only; no client records are shown.</text>
{"".join(mx)}{legend}
<g transform="translate(0,{shift})">{"".join(lines)}{"".join(body)}</g></svg>'''
open('diagrams/Einstein-Database-Schema.svg','w').write(svg)
print(W,H+shift,len(T),total_cols,n_intra,n_ext)
