"""Render high-level architecture diagrams for Einstein (matplotlib; no external tools required).
Outputs diagrams/arch_*.png.  Each diagram is described in docs/Einstein-Architecture.md."""
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

PAL = dict(client="#E3F2FD", edge="#FFF8E1", app="#E8F5E9", data="#F3E5F5", ext="#ECEFF1", sec="#FFEBEE", ops="#E0F2F1")
def canvas(w, h, title, sub=None):
    fig, ax = plt.subplots(figsize=(w, h)); ax.set_xlim(0, w); ax.set_ylim(0, h); ax.axis("off")
    ax.text(0.3, h-0.35, title, fontsize=16, fontweight="bold", va="center")
    if sub: ax.text(0.3, h-0.75, sub, fontsize=9.5, color="#555", va="center")
    return fig, ax
def box(ax, x, y, w, h, text, fc="#FFF", ec="#37474F", fs=9, bold=False, lw=1.2, ls="-", z=2, ha="center", color="black"):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.1", fc=fc, ec=ec, lw=lw, ls=ls, zorder=z))
    tx = x+w/2 if ha=="center" else x+0.12
    ax.text(tx, y+h/2, text, ha=ha, va="center", fontsize=fs, fontweight="bold" if bold else "normal", zorder=z+1, color=color, linespacing=1.25)
def group(ax, x, y, w, h, label, fc="#FAFAFA", ec="#90A4AE"):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.12", fc=fc, ec=ec, lw=1.2, ls="--", zorder=0))
    ax.text(x+0.15, y+h-0.2, label, fontsize=9.5, fontweight="bold", color="#37474F", va="center", zorder=1)
def arrow(ax, p, q, label=None, both=False, color="#455A64", rad=0.0, fs=7.5, off=(0,0.12), ls="-"):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle="<->" if both else "->", mutation_scale=11, color=color, lw=1.2, ls=ls,
                 connectionstyle=f"arc3,rad={rad}", zorder=1))
    if label: ax.text((p[0]+q[0])/2+off[0], (p[1]+q[1])/2+off[1], label, fontsize=fs, ha="center", color="#37474F", zorder=4,
                      bbox=dict(fc="white", ec="none", pad=0.6, alpha=0.9))
def save(fig, name): fig.savefig(f"diagrams/{name}.png", dpi=120, bbox_inches="tight", facecolor="white"); plt.close(fig)

# 1. System context -------------------------------------------------------
fig, ax = canvas(15, 9.2, "1. System context: Einstein and its users and partners",
                 "Release 1: Minnesota Twin Cities. Excluded by design: telemedicine, boarding, prescriptions, laboratory processing.")
box(ax, 5.4, 3.5, 4.2, 2.2, "EINSTEIN\nAnamora enterprise application\n\nIntake | Scheduling | Visit records\nControlled substances | Custody\nAftercare | Inventory | Payments\nReports | Surveys", fc="#C8E6C9", fs=10.5, bold=True, lw=2)
users = [("Care Coordinator\n(intake, scheduling)",0.4,7.2),("Guide\n(family, custody, payment)",3.4,7.2),("Veterinarian\n(consent, medical, CS)",6.4,7.2),
         ("Aftercare\n(return of remains)",9.4,7.2),("Operations\n(inventory, tags, vehicles)",12.2,7.2)]
for t,x,y in users:
    box(ax, x, y, 2.6, 1.0, t, fc=PAL["client"], fs=8.5)
    arrow(ax, (x+1.3, y), (7.5 if x>5 else 7.0 if x>2 else 6.2, 5.7))
box(ax, 0.4, 5.55, 2.6, 0.9, "Management\n(reports, issues, partners)", fc=PAL["client"], fs=8.5); arrow(ax,(3.0,5.9),(5.4,5.0),"web / tablet")
box(ax, 0.4, 3.4, 2.6, 0.9, "Client (family)\nportal links, forms, pay, survey", fc="#E1F5FE", fs=8.5); arrow(ax,(3.0,3.85),(5.4,4.2),"secure links", both=True)
box(ax, 0.4, 1.4, 2.6, 0.9, "Referring clinic\nrecords and status notices", fc="#E1F5FE", fs=8.5); arrow(ax,(3.0,1.9),(5.4,3.7),"email / link", both=True)
ext = [("Stripe\npayments, refunds, webhooks",12.0,4.7),("QuickBooks\naccounting",12.0,3.4),("HR system\nhiring, benefits, roster",12.0,2.1),
       ("Messaging\nSMS and email",12.0,0.8),("Maps / routing",8.2,0.5),("Crematory partner\ncustody, completion",5.0,0.5),("Suppliers\nordering",1.6,0.5)]
for t,x,y in ext:
    box(ax, x, y, 2.8 if x>11 else 2.6, 0.95, t, fc=PAL["ext"], fs=8.5)
arrow(ax,(9.6,4.9),(12.0,5.15),"API + webhooks",both=True); arrow(ax,(9.6,4.5),(12.0,3.9),"adapter",both=True)
arrow(ax,(9.6,4.0),(12.0,2.6),"roster, roles",both=True); arrow(ax,(9.2,3.5),(12.0,1.3),"",both=False)
arrow(ax,(8.6,3.5),(9.0,1.45),"routes"); arrow(ax,(6.8,3.5),(6.3,1.45),"transfers",both=True); arrow(ax,(5.6,3.5),(3.3,0.95),"POs")
box(ax, 0.3, 0.05, 1.6, 0.0, "", fc="white", ec="white")
save(fig, "arch_1_context")

# 2. Logical architecture ---------------------------------------------------
fig, ax = canvas(15, 11.7, "2. Logical architecture: layers and modules",
                 "Modular monolith with strict module boundaries; event outbox makes later extraction to services possible.")
group(ax, 0.3, 9.0, 14.4, 1.3, "Presentation: hardware-independent clients")
for i,t in enumerate(["PWA: phone and tablet\n(field roles, offline-first)","Desktop web app\n(coordinator, ops, management)","Client portal\n(forms, pay, survey)","Public REST API\n(OAuth2, OpenAPI)"]):
    box(ax, 0.6+i*3.55, 9.15, 3.2, 0.75, t, fc=PAL["client"], fs=8.5)
group(ax, 0.3, 7.5, 14.4, 1.25, "Edge and security")
for i,t in enumerate(["WAF + TLS 1.2+","API gateway\nrate limit, versioning","Identity: SSO/OIDC + MFA\nRBAC + ABAC","Webhook ingress\n(Stripe verified)"]):
    box(ax, 0.6+i*3.55, 7.62, 3.2, 0.7, t, fc=PAL["sec"], fs=8.5)
group(ax, 0.3, 3.3, 14.4, 3.95, "Application layer: domain modules (each = bounded context, own repository, no cross-module table access)")
mods = ["Intake and\nCase", "Scheduling\nand Routing", "Visit and\nMedical Record", "Controlled\nSubstances", "Custody and\nAftercare",
        "Payments and\nRefunds", "Inventory and\nProcurement", "Surveys and\nComplaints", "Reporting and\nAnalytics", "Compliance\nand Policy"]
for i,t in enumerate(mods):
    box(ax, 0.6+(i%5)*2.8, 5.6-(i//5)*1.15, 2.55, 0.95, t, fc=PAL["app"], fs=9, bold=True)
box(ax, 0.6, 3.5, 13.8, 0.75, "Shared kernel: Entity / Party / Case / Jurisdiction / Policy / Device abstractions | state machines | Money | audit | error model | event bus (outbox)", fc="#C8E6C9", fs=9)
group(ax, 0.3, 1.65, 14.4, 1.4, "Integration layer: adapters implementing IntegrationAdapter")
for i,t in enumerate(["StripeAdapter","QuickBooksAdapter","HRAdapter","MessagingAdapter","MapRoutingAdapter","CrematoryAdapter"]):
    box(ax, 0.6+i*2.35, 1.85, 2.15, 0.7, t, fc=PAL["edge"], fs=8.5)
group(ax, 0.3, 0.15, 14.4, 1.3, "Data layer")
for i,t in enumerate(["PostgreSQL 15+\n12 schemas, append-only ledgers","Object store (encrypted)\nsignatures, forms, photos","Queue / outbox worker","Search + analytics read replica","Secrets / KMS"]):
    box(ax, 0.6+i*2.8, 0.3, 2.6, 0.75, t, fc=PAL["data"], fs=8)
for x in (2.2,5.8,9.4,13.0): arrow(ax,(x,9.15),(x,8.32))
for x in (2.2,5.8,9.4,13.0): arrow(ax,(x,7.62),(x,7.25))
arrow(ax,(7.5,3.3),(7.5,3.05)); arrow(ax,(7.5,1.65),(7.5,1.45))
save(fig, "arch_2_logical")

# 3. Object model ---------------------------------------------------------
fig, ax = canvas(15, 10.3, "3. Object-oriented design: parent objects and hardware-specific children",
                 "Business logic depends only on abstract parents. Hardware and jurisdiction specifics live in child classes or configuration instances.")
def cls(x, y, name, fields=None, fc="#FFFFFF", w=2.9):
    h = 0.45 + 0.19*len(fields or [])
    box(ax, x, y, w, h, "", fc=fc)
    ax.text(x+w/2, y+h-0.22, name, ha="center", fontsize=9 if fields else 8, fontweight="bold", zorder=4)
    for i,f in enumerate(fields or []): ax.text(x+0.1, y+h-0.5-0.19*i, f, fontsize=7.3, zorder=4, family="monospace")
    return (x+w/2, y+h, y)
def inh(parent, child):  # hollow arrow: child -> parent
    ax.add_patch(FancyArrowPatch((child[0], child[1]), (parent[0], parent[2]), arrowstyle="-|>", mutation_scale=12, fc="white", ec="#37474F", lw=1.1, zorder=1))
pj = cls(0.4, 7.9, "<<abstract>> Jurisdiction", ["code, level, parent","taxRules(), retentionRules()","transportRules(), csRules()"], "#E8EEF7")
for i,n in enumerate(["UnitedStates","MinnesotaState","TwinCitiesMetro","FutureState"]):
    c = cls(0.4+i*0.0, 6.3-i*0.0, n, [], "#E8EEF7", 0.0) if False else None
for i,(n,x) in enumerate([("MinnesotaState",0.2),("TwinCitiesMetro",0.2),("<future> State",0.2)]):
    c = cls(x+0.1, 6.55-i*0.7, n, [], "#E8EEF7", 2.7); inh(pj, (c[0], c[1], c[2]))
pc = cls(3.7, 7.9, "<<abstract>> Case", ["caseId, state, owner","transition(event)","gates(): GateResult[]"], "#FFF3E0")
for i,n in enumerate(["IntakeCase (15 states)","AftercareCase (18 states + holds)"]):
    c = cls(3.8, 6.75-i*0.75, n, [], "#FFF3E0", 2.7); inh(pc, (c[0], c[1], c[2]))
pp = cls(7.0, 7.9, "<<abstract>> Party", ["partyId, name, contact","consentFlags"], "#E6F4EA")
for i,n in enumerate(["Client","Patient (dog|cat)","ReferringClinic","CrematoryPartner","Supplier","Employee"]):
    c = cls(7.1, 7.0-i*0.5, n, [], "#E6F4EA", 2.7); inh(pp, (c[0], c[1], c[2]))
pi = cls(10.3, 7.9, "<<abstract>> Item", ["sku, unit, lot, expiry","reorderPolicy()"], "#E8F5E9")
for i,n in enumerate(["Consumable","Equipment","MemorialItem","CustodyTag","ControlledSubstanceContainer"]):
    c = cls(10.4, 7.2-i*0.5, n, [], "#E8F5E9", 3.2); inh(pi, (c[0], c[1], c[2]))
pd = cls(0.4, 2.9, "<<abstract>> Device", ["capabilities: Set<Capability>","scanCode(), captureSignature()","print(label), locate(), takePayment()"], "#E3F2FD", 3.9)
for i,n in enumerate(["IOSPhone","AndroidPhone","Tablet","DesktopBrowser","ZebraLabelPrinter","StripeTerminalReader"]):
    x = 0.4+(i%3)*1.25 if False else 0.4; 
    c = cls(0.4 + (i%2)*1.98, 1.85-(i//2)*0.55, n, [], "#E3F2FD", 1.92); inh(pd, (c[0]+(0.9 if i%2==0 else -0.9), c[1], c[2]))
pa = cls(4.6, 2.9, "<<abstract>> IntegrationAdapter", ["healthCheck()","send(request): Result","handleWebhook(payload)","idempotencyKey(), retryPolicy"], "#FFFDE7", 3.9)
for i,n in enumerate(["StripeAdapter","QuickBooksAdapter","HRAdapter","MessagingAdapter","MapRoutingAdapter","CrematoryAdapter"]):
    c = cls(4.6 + (i%2)*1.98, 1.85-(i//2)*0.55, n, [], "#FFFDE7", 1.92); inh(pa, (c[0]+(0.9 if i%2==0 else -0.9), c[1], c[2]))
pol = cls(8.8, 2.9, "<<abstract>> Policy", ["jurisdictionId, effectiveFrom/To","evaluate(context): Decision","approvedBy"], "#F5F5F5", 3.9)
for i,n in enumerate(["PricingPolicy","TaxPolicy","PaymentGatePolicy","RetentionPolicy","ServiceAreaPolicy","TransportStoragePolicy"]):
    c = cls(8.8 + (i%2)*1.98, 1.85-(i//2)*0.55, n, [], "#F5F5F5", 1.92); inh(pol, (c[0]+(0.9 if i%2==0 else -0.9), c[1], c[2]))
ax.text(0.4, 0.25, "Arrow with hollow head = inheritance. Jurisdiction and Policy children are configuration instances (database rows) for states and rules; Device and Adapter children are code classes selected at runtime.", fontsize=8, color="#555")
save(fig, "arch_3_object_model")

# 4. Offline / device flow ------------------------------------------------
fig, ax = canvas(15, 8, "4. Field device architecture: offline-first and hardware abstraction",
                 "Phones and tablets run the same application; capabilities (camera, scanner, signature, GPS, payment reader) come through Device children.")
group(ax, 0.3, 3.0, 6.6, 4.0, "Field device (phone or tablet)")
box(ax, 0.6, 5.7, 6.0, 0.8, "Role UI: Guide / Veterinarian / Aftercare / Operations", fc=PAL["client"], fs=9)
box(ax, 0.6, 4.6, 6.0, 0.8, "Domain services (same code as server):\nconsent gate, CS math, custody rules", fc=PAL["app"], fs=9)
box(ax, 0.6, 3.5, 2.9, 0.8, "Encrypted local store\n(SQLite + keystore)", fc=PAL["data"], fs=8.5)
box(ax, 3.7, 3.5, 2.9, 0.8, "Device abstraction layer\nDevice.capabilities", fc="#E3F2FD", fs=8.5)
arrow(ax,(3.6,5.7),(3.6,5.4)); arrow(ax,(2.0,4.6),(2.0,4.3)); arrow(ax,(5.1,4.6),(5.1,4.3))
for i,t in enumerate(["Camera / QR","Signature pad","GPS","Label printer","Tap to pay"]):
    box(ax, 0.4+i*1.38, 1.85, 1.28, 0.7, t, fc="#FFF", fs=7.5)
    arrow(ax,(5.1,3.5),(1.04+i*1.38,2.55), color="#90A4AE")
ax.text(0.5, 1.4, "Hardware-specific code exists only in Device child classes.", fontsize=8.5, color="#555")
group(ax, 8.3, 3.0, 6.4, 4.0, "Cloud")
box(ax, 8.6, 5.7, 5.8, 0.8, "Sync service: batched, idempotent,\nordered by device clock + server time", fc=PAL["edge"], fs=9)
box(ax, 8.6, 4.6, 5.8, 0.8, "Conflict policy: append-only ledgers never conflict;\nmutable records use field-level merge or review queue", fc=PAL["sec"], fs=8.5)
box(ax, 8.6, 3.5, 5.8, 0.8, "PostgreSQL + object store + outbox", fc=PAL["data"], fs=9)
arrow(ax,(6.9,6.1),(8.3,6.1),"HTTPS (mTLS optional)",both=True,off=(0,0.18)); arrow(ax,(11.5,5.7),(11.5,5.4)); arrow(ax,(11.5,4.6),(11.5,4.3))
box(ax, 8.6, 1.4, 5.8, 1.1, "Offline rules: visit packet pre-fetched the evening before;\nconsent, CS entries, custody events, payments queued;\nremote wipe and auto-lock; no card data stored", fc="#FFF", fs=8.5)
save(fig, "arch_4_field_offline")

# 5. Integration + data flow ------------------------------------------------
fig, ax = canvas(15, 8, "5. Integration architecture: adapters, outbox and webhooks",
                 "No module calls an external system directly; all traffic passes through an adapter with retries, idempotency and an error queue.")
box(ax, 0.4, 3.3, 3.2, 1.6, "Domain modules\n(Payments, Inventory,\nHR roster, Aftercare...)", fc=PAL["app"], fs=9.5, bold=True)
box(ax, 4.4, 3.3, 2.6, 1.6, "Transactional\noutbox table\n(same DB transaction)", fc=PAL["data"], fs=9)
box(ax, 7.8, 3.3, 2.6, 1.6, "Outbox worker\nretry + backoff\ndead-letter queue", fc=PAL["edge"], fs=9)
arrow(ax,(3.6,4.1),(4.4,4.1)); arrow(ax,(7.0,4.1),(7.8,4.1))
for i,(t,y) in enumerate([("Stripe adapter",6.0),("QuickBooks adapter",5.0),("HR adapter",4.0),("Messaging adapter",3.0),("Maps adapter",2.0),("Crematory adapter",1.0)]):
    box(ax, 11.0, y, 2.2, 0.75, t, fc=PAL["edge"], fs=8.5)
    arrow(ax,(10.4,4.1),(11.0,y+0.37), color="#90A4AE")
    box(ax, 13.5, y, 1.3, 0.75, ["Stripe","QuickBooks","HR","SMS/email","Maps","Crematory"][i], fc=PAL["ext"], fs=8)
    arrow(ax,(13.2,y+0.37),(13.5,y+0.37),both=True)
box(ax, 0.4, 0.8, 5.5, 1.3, "Webhook ingress (Stripe, partners): \nverify signature -> store event id (unique) ->\nacknowledge fast -> process async -> idempotent update", fc=PAL["sec"], fs=8.5)
arrow(ax,(6.0,1.45),(7.8,3.3),"verified events", color="#C62828", ls="--", off=(-0.2,-0.3))
ax.text(0.4, 6.6, "Every call logged in platform.integration_log; secrets from KMS; per-adapter circuit breaker.", fontsize=9, color="#555")
save(fig, "arch_5_integration")

# 6. Deployment and security zones -----------------------------------------
fig, ax = canvas(15, 9.0, "6. Deployment and security zones",
                 "Cloud-hosted, region-pinned to the United States; zone boundaries enforce least privilege.")
group(ax, 0.3, 6.2, 14.4, 1.6, "Public zone", fc="#FFFDE7")
box(ax, 0.7, 6.4, 3.0, 0.9, "Users: phones, tablets,\nbrowsers, client links", fc=PAL["client"], fs=8.5)
box(ax, 4.2, 6.4, 3.0, 0.9, "CDN + WAF + DDoS", fc=PAL["sec"], fs=8.5)
box(ax, 7.7, 6.4, 3.0, 0.9, "Stripe / SMS / partner\ninbound webhooks", fc=PAL["ext"], fs=8.5)
group(ax, 0.3, 3.7, 14.4, 2.2, "Application zone (private subnets)", fc="#F1F8E9")
box(ax, 0.7, 3.95, 3.0, 1.2, "API / app containers\n(autoscaled, 2+ AZ)", fc=PAL["app"], fs=9)
box(ax, 4.2, 3.95, 3.0, 1.2, "Background workers\n(outbox, reports, surveys)", fc=PAL["app"], fs=9)
box(ax, 7.7, 3.95, 3.0, 1.2, "Identity provider (OIDC/MFA)\nSecrets and KMS", fc=PAL["sec"], fs=9)
box(ax, 11.2, 3.95, 3.0, 1.2, "Observability: logs, metrics,\nalerts, audit export", fc=PAL["ops"], fs=9)
group(ax, 0.3, 0.9, 14.4, 2.4, "Data zone (no internet route)", fc="#F3E5F5")
box(ax, 0.7, 1.15, 3.0, 1.2, "PostgreSQL primary\n+ standby (multi-AZ)\nencrypted at rest", fc=PAL["data"], fs=9)
box(ax, 4.2, 1.15, 3.0, 1.2, "Read replica\nreports and analytics", fc=PAL["data"], fs=9)
box(ax, 7.7, 1.15, 3.0, 1.2, "Object store\nSSE-KMS, versioned,\nWORM for CS records", fc=PAL["data"], fs=9)
box(ax, 11.2, 1.15, 3.0, 1.2, "Backups\nPITR, cross-region copy\nRPO 15 min / RTO 4 h", fc=PAL["data"], fs=9)
for x in (2.2,5.7,9.2): arrow(ax,(x,6.4),(x,5.15))
for x in (2.2,5.7,9.2,12.7): arrow(ax,(x if x<12 else 11.7,3.95),(x if x<12 else 11.7,2.35), color="#90A4AE")
ax.text(0.4, 0.4, "Zone rules: only the application zone reaches the data zone; staff reach admin tools through SSO + MFA; production data never copied to lower environments without masking.", fontsize=8.8, color="#555")
save(fig, "arch_6_deployment")

# 7. Case lifecycle ------------------------------------------------------
fig, ax = canvas(15, 7.4, "7. End-to-end case lifecycle with gates and system ownership",
                 "Each stage has one accountable owner, an explicit gate, and a persisted state history (ARC-10).")
stages = [("INTAKE\nCare Coordinator\n15 states","Ready for Service gate\n12-item checklist"),("SCHEDULE\nOperations\nroute draft + kits","Evening readiness\nclosed out"),
          ("IN-HOME VISIT\nGuide + Veterinarian","Consent, death confirmed,\nCS entries signed"),("CUSTODY\nGuide / Operations\ntag + events","Two-person tag check,\nidentity hold"),
          ("AFTERCARE\nAftercare + Ops\n18 states + 5 holds","6 aftercare gates,\naccepted to complete"),("CLOSE + LEARN\nManagement","Survey sent,\nreports, recovery")]
for i,(a,g) in enumerate(stages):
    x = 0.4+i*2.4
    box(ax, x, 3.3, 2.1, 1.7, a, fc=[PAL["client"],PAL["ops"],"#FCE4EC",PAL["data"],PAL["app"],PAL["edge"]][i], fs=9, bold=True)
    box(ax, x, 1.5, 2.1, 1.1, g, fc="#FFF", fs=8, ls="--")
    arrow(ax,(x+1.05,3.3),(x+1.05,2.6))
    if i<5: arrow(ax,(x+2.1,4.15),(x+2.4,4.15))
box(ax, 0.4, 5.4, 14.2, 0.7, "Parallel threads: Payments (quote, collect, refund, QuickBooks)  |  Controlled substances (transfer, use, reconcile, DEA records)  |  Inventory  |  Audit", fc="#F5F5F5", fs=9)
ax.text(0.4, 0.8, "Holds: Identity, Authorization, Custody, Family Decision Pending, Partner Delay can pause Aftercare at any state.", fontsize=8.8, color="#555")
save(fig, "arch_7_lifecycle")
print("done")
