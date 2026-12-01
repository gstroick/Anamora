"""Render entity-relationship diagrams from db/schema.json (introspected from the validated PostgreSQL schema).
Inputs : db/schema.json   (tables, columns, primary keys, foreign keys)
Outputs: diagrams/erd_<schema>.png and diagrams/erd_overview.png ; docs/erd.mmd (Mermaid source)."""
import json, math, collections
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

d = json.load(open("db/schema.json"))
pk = {(r["s"], r["t"], r["c"]) for r in d["pks"]}
fkcols = {(r["s"], r["t"], r["c"]): (r["rs"], r["rt"]) for r in d["fks"]}
tables = collections.OrderedDict()
for r in d["cols"]:
    tables.setdefault((r["s"], r["t"]), []).append(r)
# drop views (no PK) from ERDs
views = {k for k in tables if not any(p[0:2] == k for p in pk)}
tables = {k: v for k, v in tables.items() if k not in views}
COLORS = {"ref":"#E8EEF7","hr":"#EDE7F6","party":"#E6F4EA","casework":"#FFF3E0","sched":"#E0F2F1","visit":"#FCE4EC",
          "cs":"#FFEBEE","custody":"#F3E5F5","fin":"#FFFDE7","inv":"#E8F5E9","comms":"#E1F5FE","platform":"#ECEFF1"}
TITLES = {"ref":"Reference and jurisdictions","hr":"Human resources","party":"Parties (clients, patients, clinics, partners)",
 "casework":"Case file and intake","sched":"Scheduling and routing","visit":"In-home visit and medical record",
 "cs":"Controlled substances and temperature","custody":"Chain of custody and aftercare","fin":"Pricing, payments and refunds",
 "inv":"Inventory and procurement","comms":"Communications, surveys and complaints","platform":"Platform, audit and integration"}

def short(r):
    t = r["d"].replace("timestamp with time zone","timestamptz").replace("character varying","varchar").replace("double precision","float8")
    t = t.replace("ARRAY","array").replace("USER-DEFINED","enum").replace("without time zone","")
    return t

def draw(schema, path):
    tl = [k for k in tables if k[0] == schema]
    n = len(tl); cols = 3 if n > 6 else 2 if n > 2 else n
    cols = max(cols,1); rows = math.ceil(n / cols)
    LH, W, GAPX, GAPY = 0.22, 4.3, 1.6, 0.8
    sizes = {k: (W, LH * (len(tables[k]) + 1.4)) for k in tl}
    rowh = [max(sizes[tl[i]][1] for i in range(r*cols, min(n,(r+1)*cols))) for r in range(rows)]
    pos = {}
    y = 0
    for r in range(rows):
        for c in range(cols):
            i = r*cols+c
            if i >= n: break
            pos[tl[i]] = (c*(W+GAPX), -(y + sizes[tl[i]][1]))
        y += rowh[r] + GAPY
    fig_w = cols*(W+GAPX)+1; fig_h = y + 2.2
    fig, ax = plt.subplots(figsize=(fig_w*0.95, fig_h*0.95))
    ax.set_xlim(-1, fig_w-1); ax.set_ylim(-fig_h+1.2, 1.2); ax.axis("off")
    ax.text(-0.8, 0.8, f"Einstein ERD — {TITLES[schema]}  (schema: {schema})", fontsize=15, fontweight="bold", va="center")
    ax.text(-0.8, 0.45, "PK = primary key, FK = foreign key; dashed lines are relationships; 'ext:' marks a foreign key into another schema", fontsize=8.5, color="#555", va="center")
    boxes = {}
    for k in tl:
        x, yb = pos[k]; w, h = sizes[k]
        ax.add_patch(FancyBboxPatch((x, yb), w, h, boxstyle="round,pad=0.02,rounding_size=0.08", fc="white", ec="#37474F", lw=1.1, zorder=3))
        ax.add_patch(FancyBboxPatch((x, yb+h-LH*1.3), w, LH*1.3, boxstyle="round,pad=0.02,rounding_size=0.08", fc=COLORS[schema], ec="#37474F", lw=1.1, zorder=4))
        ax.text(x+0.1, yb+h-LH*0.65, k[1], fontsize=9.5, fontweight="bold", va="center", zorder=5)
        for j, r in enumerate(tables[k]):
            cy = yb+h-LH*1.3-LH*(j+0.55)
            key = (k[0],k[1],r["c"])
            tag = "PK " if key in pk else ""
            if key in fkcols:
                tag += "FK" if fkcols[key][0]==schema else "ext"
            ax.text(x+0.1, cy, tag, fontsize=6.8, color="#C62828" if "PK" in tag else "#1565C0", va="center", family="monospace", zorder=5)
            ax.text(x+0.62, cy, r["c"], fontsize=7.4, va="center", fontweight="bold" if key in pk else "normal", zorder=5)
            ax.text(x+w-0.08, cy, short(r)+("" if r["n"]=="NO" else "?"), fontsize=6.6, color="#555", va="center", ha="right", zorder=5)
        boxes[k] = (x, yb, w, h)
    for r in d["fks"]:
        a = (r["s"], r["t"]); b = (r["rs"], r["rt"])
        if a in boxes and b in boxes and a != b:
            xa,ya,wa,ha = boxes[a]; xb,yb_,wb,hb = boxes[b]
            ca = (xa+wa/2, ya+ha/2); cb = (xb+wb/2, yb_+hb/2)
            def edge(bx, frm):
                x,y_,w,h = bx; cx,cy_ = x+w/2,y_+h/2; dx,dy = frm[0]-cx, frm[1]-cy_
                if dx==0 and dy==0: return cx,cy_
                s = min((w/2)/abs(dx) if dx else 9e9, (h/2)/abs(dy) if dy else 9e9)
                return cx+dx*s, cy_+dy*s
            p1, p2 = edge(boxes[a], cb), edge(boxes[b], ca)
            ax.annotate("", xy=p2, xytext=p1, arrowprops=dict(arrowstyle="->", color="#546E7A", lw=0.9, ls="--", shrinkA=0, shrinkB=0, zorder=1))
        elif a in boxes and a == b:
            x,y_,w,h = boxes[a]
            ax.annotate("", xy=(x+w, y_+h*0.6), xytext=(x+w, y_+h*0.8), arrowprops=dict(arrowstyle="->", connectionstyle="arc3,rad=-1.6", color="#546E7A", lw=0.9, ls="--"))
    # external references legend
    ext = sorted({(r["rs"], r["rt"]) for r in d["fks"] if r["s"]==schema and r["rs"]!=schema})
    if ext:
        ax.text(-0.8, -fig_h+1.5, "External references: " + ", ".join(f"{s}.{t}" for s,t in ext), fontsize=7.5, color="#1565C0", wrap=True, va="bottom")
    fig.savefig(path, dpi=110, bbox_inches="tight", facecolor="white"); plt.close(fig)

for s in COLORS: draw(s, f"diagrams/erd_{s}.png")

# Overview: layered schema dependency diagram (foundation schemas shown as a band, not edges)
FOUND = ["ref","hr","platform"]
LAY = {"party":(0.0,2),"casework":(0.0,1),"sched":(-1.1,1),"fin":(1.1,1),"visit":(-1.1,0),"cs":(0.0,0),"inv":(1.1,0),"custody":(-0.55,-1),"comms":(0.55,-1)}
fig, ax = plt.subplots(figsize=(13, 9)); ax.axis("off"); ax.set_xlim(-1.9,1.9); ax.set_ylim(-2.6,3.1)
P = {s_:(x*1.35, y*1.1) for s_,(x,y) in LAY.items()}
cnt = collections.Counter()
for r in d["fks"]:
    if r["s"]!=r["rs"] and r["s"] in P and r["rs"] in P: cnt[(r["s"],r["rs"])]+=1
for (a,b),n in cnt.items():
    ax.annotate("", xy=P[b], xytext=P[a], arrowprops=dict(arrowstyle="->", color="#455A64", lw=0.6+0.35*n, alpha=0.8, shrinkA=30, shrinkB=30, connectionstyle="arc3,rad=0.12"), zorder=1)
    mx,my=(P[a][0]+P[b][0])/2,(P[a][1]+P[b][1])/2
ntab = collections.Counter(k[0] for k in tables)
def node(s_,x,y,w=0.62):
    ax.add_patch(FancyBboxPatch((x-w/2,y-0.14),w,0.28,boxstyle="round,pad=0.01,rounding_size=0.05",fc=COLORS[s_],ec="#37474F",lw=1.4,zorder=3))
    ax.text(x,y+0.045,s_,ha="center",va="center",fontsize=12,fontweight="bold",zorder=4)
    ax.text(x,y-0.07,f"{ntab[s_]} tables",ha="center",va="center",fontsize=8.5,color="#444",zorder=4)
for s_,(x,y) in P.items(): node(s_,x,y)
ax.add_patch(FancyBboxPatch((-1.8,-2.45),3.6,0.62,boxstyle="round,pad=0.02,rounding_size=0.06",fc="#F5F5F5",ec="#90A4AE",lw=1.2,ls="--",zorder=0))
ax.text(0,-1.98,"Foundation schemas referenced by every domain (actor, jurisdiction, audit and device columns)",ha="center",fontsize=9,color="#37474F")
for k_,s_ in enumerate(FOUND): node(s_,(k_-1)*1.1,-2.25,0.8)
ax.text(-1.85,2.95,"Einstein database: schema dependency overview",fontsize=15,fontweight="bold",va="center")
ax.text(-1.85,2.7,f"{sum(ntab.values())} tables, {len(d['fks'])} foreign keys. Arrow points to the referenced schema; thicker arrow = more foreign keys.",fontsize=9.5,color="#555",va="center")
fig.savefig("diagrams/erd_overview.png", dpi=110, bbox_inches="tight", facecolor="white"); plt.close(fig)

# Mermaid source
out = ["```mermaid","erDiagram"]
for (s,t),rows in tables.items():
    out.append(f"  {s}_{t} {{")
    for r in rows:
        key = (s,t,r['c']); mark = "PK" if key in pk else ("FK" if key in fkcols else "")
        out.append(f"    {short(r).replace(' ','_')} {r['c']} {mark}".rstrip())
    out.append("  }")
for r in d["fks"]:
    out.append(f"  {r['rs']}_{r['rt']} ||--o{{ {r['s']}_{r['t']} : \"{r['c']}\"")
out.append("```")
open("docs/erd.mmd","w").write("\n".join(out))
print(len(tables), "tables;", len(d["fks"]), "FKs")
