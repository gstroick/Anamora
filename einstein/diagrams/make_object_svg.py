"""Render diagrams/Einstein-Object-Architecture.svg (classes, parents, children, example instances). Run from the einstein/ folder; no inputs."""
import html
def e(s): return html.escape(s)
W=2560
out=[]; 
LH=15
class Box:
    def __init__(s,id,x,y,w,name,attrs,meths,color,kind="class",stereo="",note=""):
        s.id,s.x,s.y,s.w,s.name,s.attrs,s.meths,s.color,s.kind,s.stereo=id,x,y,w,name,attrs,meths,color,kind,stereo
        s.h=34+(14 if stereo else 0)+ (len(attrs)*LH+10 if attrs else 6)+(len(meths)*LH+10 if meths else 0)
    @property
    def cx(s): return s.x+s.w/2
    @property
    def cy(s): return s.y+s.h/2
    def svg(s):
        a="abs" if s.kind=="abstract" else ""
        fill="#fff"; hd=s.color
        o=[f'<g><rect x="{s.x}" y="{s.y}" width="{s.w}" height="{s.h}" rx="4" fill="{fill}" stroke="{hd}" stroke-width="1.6"/>']
        hh=34+(14 if s.stereo else 0)
        o.append(f'<rect x="{s.x}" y="{s.y}" width="{s.w}" height="{hh}" rx="4" fill="{hd}" fill-opacity="0.18" stroke="{hd}" stroke-width="1.6"/>')
        ty=s.y+16
        if s.stereo: o.append(f'<text x="{s.cx}" y="{ty}" text-anchor="middle" class="st">«{e(s.stereo)}»</text>'); ty+=15
        o.append(f'<text x="{s.cx}" y="{ty+4}" text-anchor="middle" class="{"cnm ital" if s.kind=="abstract" else "cnm"}">{e(s.name)}</text>')
        y=s.y+hh+14
        for t in s.attrs: o.append(f'<text x="{s.x+10}" y="{y}" class="m">{e(t)}</text>'); y+=LH
        if s.meths:
            y=s.y+hh+(len(s.attrs)*LH+10 if s.attrs else 6)
            o.append(f'<line x1="{s.x}" x2="{s.x+s.w}" y1="{y}" y2="{y}" stroke="{hd}" stroke-width="1"/>')
            y+=15
            for t in s.meths: o.append(f'<text x="{s.x+10}" y="{y}" class="m">{e(t)}</text>'); y+=LH
        o.append('</g>'); return "".join(o)
class Obj(Box):
    def __init__(s,id,x,y,w,title,attrs,color):
        super().__init__(id,x,y,w,title,attrs,[],color,"obj")
    def svg(s):
        o=[f'<g><rect x="{s.x}" y="{s.y}" width="{s.w}" height="{s.h}" rx="12" fill="#fffdf5" stroke="{s.color}" stroke-width="1.6" stroke-dasharray="1 0"/>',
           f'<rect x="{s.x}" y="{s.y}" width="{s.w}" height="30" rx="12" fill="{s.color}" fill-opacity="0.25"/>',
           f'<text x="{s.cx}" y="{s.y+20}" text-anchor="middle" class="onm">{e(s.name)}</text>']
        y=s.y+30+14
        for t in s.attrs: o.append(f'<text x="{s.x+10}" y="{y}" class="m">{e(t)}</text>'); y+=LH
        o.append('</g>'); return "".join(o)
    # instance box height override
Obj.__init__.__defaults__=None
OBJS=[]
def fixobj(o): o.h=34+len(o.attrs)*LH+4; OBJS.append(o); return o
els=[]; paths=[]
def lane(y,h,title,color,subtitle="",inst=True):
    els.append(f'<rect x="20" y="{y}" width="{W-40}" height="{h}" rx="14" fill="{color}" fill-opacity="0.05" stroke="{color}" stroke-width="1.5"/>')
    els.append(f'<text x="40" y="{y+30}" class="lt" fill="{color}">{e(title)}</text>')
    if subtitle: els.append(f'<text x="40" y="{y+48}" class="sub">{e(subtitle)}</text>')
    if inst:
        els.append(f'<line x1="1600" x2="1600" y1="{y+14}" y2="{y+h-14}" stroke="{color}" stroke-dasharray="6 6" stroke-opacity="0.5"/>')
        els.append(f'<text x="1620" y="{y+30}" class="lt" fill="{color}" font-size="14">Instances (example objects)</text>')
    els.append(f'<text x="60" y="{y+h-12}" class="sub" font-size="11"></text>')
def tri(x,y,dirn="up"):
    # hollow triangle at parent end pointing to parent at (x,y); dirn 'up' means line comes from below
    return f'<path d="M{x} {y} L{x-9} {y+16} L{x+9} {y+16} Z" fill="#fff" stroke="#333" stroke-width="1.4"/>'
def inherit(child,parent,color="#333"):
    px,py=parent.cx,parent.y+parent.h; cx_,cy_=child.cx,child.y
    # orthogonal: from child top up to mid, across, up to parent bottom
    my=(py+cy_)/2+8
    paths.append(f'<path d="M{cx_} {cy_} L{cx_} {my} L{px} {my} L{px} {py+16}" fill="none" stroke="#333" stroke-width="1.4"/>')
    paths.append(f'<path d="M{px} {py} L{px-9} {py+16} L{px+9} {py+16} Z" fill="#fff" stroke="#333" stroke-width="1.4"/>')
def line(x1,y1,x2,y2,dash=False,arrow=True,col="#333",label=None,lx=None,ly=None,marker="arr"):
    d='stroke-dasharray="6 4"' if dash else ''
    paths.append(f'<path d="M{x1} {y1} L{x2} {y2}" stroke="{col}" stroke-width="1.3" fill="none" {d} {"marker-end=%s"%chr(34)+"url(#"+marker+")"+chr(34) if arrow else ""}/>')
    if label: paths.append(f'<text x="{lx if lx is not None else (x1+x2)/2}" y="{ly if ly is not None else (y1+y2)/2-5}" text-anchor="middle" class="lb">{e(label)}</text>')
def poly(pts,dash=False,col="#333",marker=None,label=None,lx=0,ly=0):
    d='stroke-dasharray="6 4"' if dash else ''
    m=f'marker-end="url(#{marker})"' if marker else ''
    paths.append(f'<path d="M{" L".join(f"{a} {b}" for a,b in pts)}" fill="none" stroke="{col}" stroke-width="1.3" {d} {m}/>')
    if label: paths.append(f'<text x="{lx}" y="{ly}" class="lb" text-anchor="middle">{e(label)}</text>')
def inst(o,cls,col="#777"):
    # dashed arrow from instance left edge to class right edge
    poly([(o.x,o.cy),(cls.x+cls.w+ (1600-(cls.x+cls.w))/2, o.cy),(cls.x+cls.w+ (1600-(cls.x+cls.w))/2, cls.cy),(cls.x+cls.w,cls.cy)],True,col,"arr","",0,0)
boxes=[]
def add(b): boxes.append(b); return b

# ---------- Lane 1: errors
L1=180; lane(L1,450,"1. Error hierarchy (errors.py) — one typed root, stable machine codes","#c62828","Parent: EinsteinError. Children carry a stable code, a safe message (no PHI/PII) and a context dict. IntegrationError is the only retryable child.")
c="#c62828"
root=add(Box("ee",611,L1+70,360,"EinsteinError",["code = 'EINSTEIN_ERROR'  (class attr)","retryable = False  (class attr)","message: str","context: dict[str, object]"],["__init__(message, **context)"],c,"abstract","never raised directly"))
y=L1+260
xs=[40,294,548,802,1056,1310]; W_=232
ve=add(Box("ve",xs[0],y,W_,"ValidationError",["code = 'VALIDATION'"],[],c))
gb=add(Box("gb",xs[1],y,W_,"GateBlockedError",["code = 'GATE_BLOCKED'"],[],c))
it=add(Box("it",xs[2],y,W_,"InvalidTransitionError",["code = 'INVALID_TRANSITION'"],[],c))
co=add(Box("co",xs[3],y,W_,"ComplianceError",["code = 'COMPLIANCE'"],[],c))
ie=add(Box("ie",xs[4],y,W_,"IntegrationError",["code = 'INTEGRATION'","retryable = True"],[],c))
ca=add(Box("ca",xs[5],y,W_,"CapabilityError",["code = 'DEVICE_CAPABILITY'"],[],c))
de=add(Box("de",xs[3],y+110,W_,"DiscrepancyError",["code = 'CS_DISCREPANCY'"],[],c))
for ch in (ve,gb,it,co,ie,ca): inherit(ch,root)
inherit(de,co)
i1=fixobj(Obj("i1",1640,L1+70,860,"gate : GateBlockedError",["message = 'Payment gate: payment must be secured before scheduling'","context = {frm: 'ready_for_service', to: 'scheduled'}","code = 'GATE_BLOCKED' · retryable = False"],c))
i2=fixobj(Obj("i2",1640,L1+190,860,"variance : DiscrepancyError",["message = 'Balance variance'","context = {expected: 100000, counted: 99500}   (microlitres)","code = 'CS_DISCREPANCY' · locks the Container"],c))
i3=fixobj(Obj("i3",1640,L1+310,860,"timeout : IntegrationError",["message = 'External system failed'  · retryable = True","handled by call_with_retry → dead_letter {key, error_code}"],c))
for o,cl in ((i1,gb),(i2,de),(i3,ie)): els.append(""); 
def inst_far(o,cls,off):
    xm=1610+off
    poly([(o.x,o.cy),(xm,o.cy),(xm,cls.y+cls.h+22),(cls.cx+off//2,cls.y+cls.h+22),(cls.cx+off//2,cls.y+cls.h)],True,"#888","arr")
inst_far(i1,gb,0); inst_far(i2,de,-10); inst_far(i3,ie,-20)
# ---------- Lane 2: cases
L2=L1+470; lane(L2,560,"2. Case family and state machine (cases.py, state_machine.py)","#8e24aa","Parent: Case (abstract). Children: IntakeCase (15 states) and AftercareCase (condensed 18-state model). Each owns one StateMachine (composition).")
c="#8e24aa"
case=add(Box("case",420,L2+70,440,"Case",["case_id: str (uuid)","machine: StateMachine"],["gates() -> list[str]   «abstract»","transition(to, actor_id, reason='')"],c,"abstract","abstract parent"))
sm=add(Box("sm",1040,L2+70,520,"StateMachine",["state: str","transitions: dict[str, set[str]]","guards: dict[(from,to), list[Guard]]","history: list[(from,to,utc,actor,reason)]  append-only"],["can(to) -> bool","move(to, actor_id, reason='')  raises InvalidTransition/GateBlocked"],c,"class","@dataclass · table-driven"))
ic=add(Box("ic",110,L2+330,470,"IntakeCase",["flags: dict[str,bool]   7 RFS items","payment_secured: bool = False","blocking_tasks: int = 0"],["gates() -> list[str]   missing RFS items","__post_init__()  builds 15-state table + guards"],c,"class","@dataclass · child"))
ac=add(Box("ac",720,L2+330,480,"AftercareCase",["identity_verified: bool = False"],["gates() -> ['identity'] unless verified","__post_init__()  9 path states + 5 holds"],c,"class","@dataclass · child"))
inherit(ic,case); inherit(ac,case)
# composition Case -> StateMachine
poly([(case.x+case.w,case.y+45),(sm.x-14,case.y+45)],False,"#333",None)
paths.append(f'<path d="M{sm.x} {case.y+45} L{sm.x-8} {case.y+39} L{sm.x-16} {case.y+45} L{sm.x-8} {case.y+51} Z" fill="#333"/>')
paths.append(f'<text x="{(case.x+case.w+sm.x)/2}" y="{case.y+38}" text-anchor="middle" class="lb">1 owns 1 · machine</text>')
sm_i=fixobj(Obj("sm1",1640,L2+70,860,"m1 : StateMachine   (owned by intake1)",["state = 'ready_for_service'","transitions = {inquiry:{contact_attempted,declined_referred}, … 15 states}","guards = {(operations_review,ready_for_service): [rfs], (ready_for_service,scheduled): [payment]}","history = [(…,'operations_review','ready_for_service', actor 'u7', reason)]  append-only"],c))
in1=fixobj(Obj("in1",1640,L2+210,860,"intake1 : IntakeCase",["case_id = 'c1'","flags = {clinical✔, safety✔, records✔, consent_pathway✔, payment✔, aftercare✔, operations✔}","payment_secured = True · blocking_tasks = 0 → gates() = []","persists to casework.case_file, casework.rfs_checklist, casework.case_state_history"],c))
af1=fixobj(Obj("af1",1640,L2+360,860,"aftercare1 : AftercareCase",["case_id = 'a1' · identity_verified = False","machine.state = 'identity_hold'  (one of 5 holds)","gates() = ['identity']  → ready_for_return → return_scheduled is blocked","persists to custody.aftercare_case, custody.aftercare_gate, custody.aftercare_state_history"],c))
inst_far(in1,ic,0); inst_far(af1,ac,-12)
poly([(sm_i.x,sm_i.cy),(1600+8,sm_i.cy),(1600+8,sm.cy),(sm.x+sm.w,sm.cy)],True,"#888","arr")
poly([(in1.x+430,in1.y),(in1.x+430,sm_i.y+sm_i.h)],False,"#333","arr","owns",in1.x+450,in1.y-6)
# ---------- Lane 3: devices
L3=L2+580; lane(L3,380,"3. Device family (devices.py) — business code asks for capabilities, never hardware APIs","#00897b","Parent: Device (abstract). Children: PhoneDevice, ZebraLabelPrinter. Capability is an enum of what a device can do.")
c="#00897b"
dev=add(Box("dev",330,L3+70,480,"Device",["capabilities: frozenset[Capability]"],["require(cap)  raises CapabilityError","scan_code() -> str   needs SCANNER or CAMERA","capture_signature() -> bytes   needs SIGNATURE","_scan() -> str   «abstract»","_signature() -> bytes"],c,"abstract","abstract parent"))
cap=add(Box("cap",980,L3+70,300,"Capability",["CAMERA = 'camera'","SCANNER = 'scanner'","SIGNATURE = 'signature'","GPS = 'gps'","PRINTER = 'printer'","PAYMENT = 'payment'"],[],c,"class","enum (str)"))
ph=add(Box("ph",90,L3+270-60+40,420,"PhoneDevice",["capabilities = {CAMERA, GPS, SIGNATURE}"],["_scan()  platform bridge (to implement)"],c,"class","child"))
zp=add(Box("zp",640,L3+270-60+40,420,"ZebraLabelPrinter",["capabilities = {PRINTER}"],["_scan()  raises CapabilityError"],c,"class","child"))
inherit(ph,dev); inherit(zp,dev)
line(dev.x+dev.w,dev.y+40,cap.x,dev.y+40,True,"#333",True,"has set of",(dev.x+dev.w+cap.x)/2,dev.y+32)
p1=fixobj(Obj("p1",1640,L3+70,860,"phone1 : PhoneDevice",["capabilities = {camera, gps, signature}","phone1.capture_signature() → PNG bytes","phone1.scan_code() → QR text (camera fallback when no SCANNER)","registered in platform.device; used by visit.consent_record.device_id"],c))
z1=fixobj(Obj("z1",1640,L3+200,860,"printer1 : ZebraLabelPrinter",["capabilities = {printer}","printer1.scan_code() → raises CapabilityError('Device lacks capability')","prints custody tags (custody.custody_tag)"],c))
inst_far(p1,ph,0); inst_far(z1,zp,-12)
# ---------- Lane 4: jurisdiction & money
L4=L3+400; lane(L4,570,"4. Jurisdiction family, money and tax (jurisdiction.py, money.py, tax.py)","#3b6fb6","Parent: Jurisdiction (abstract). Children: MinnesotaState, TwinCitiesMetro (delegates to its parent). New states are added as new children (ARC-4).")
c="#3b6fb6"
jur=add(Box("jur",330,L4+70,520,"Jurisdiction",["code: str","parent: Jurisdiction | None"],["tax_rate_millibp(item_kind) -> int   «abstract»","record_retention_years() -> int   «abstract»","records_release_days() -> int   «abstract»"],c,"abstract","abstract parent"))
mn=add(Box("mn",30,L4+300,420,"MinnesotaState",["code = 'US-MN'","state_rate = 6875   (6.875%)"],["tax_rate_millibp: cremation/service 0, else state_rate","record_retention_years() = 3  (placeholder)","records_release_days() = 14"],c,"class","@dataclass · child"))
tc=add(Box("tc",540,L4+300,470,"TwinCitiesMetro",["code = 'US-MN-TC'","parent: Jurisdiction   (required)","local_add_on: dict[item_kind, int]"],["tax_rate_millibp = parent rate + local add-on (if taxable)","retention / release days → delegates to parent"],c,"class","@dataclass · child"))
inherit(mn,jur); inherit(tc,jur)
# parent self-association
poly([(jur.x+jur.w,jur.y+30),(jur.x+jur.w+50,jur.y+30),(jur.x+jur.w+50,jur.y+80),(jur.x+jur.w,jur.y+80)],False,"#333","arr","parent 0..1",jur.x+jur.w+60,jur.y+58)
# LineItem / Money / tax_for
li=add(Box("li",1090,L4+70,440,"LineItem",["description: str","kind: 'cremation'|'urn'|'memorial'|'service'","price: Money","bundled_with_urn: bool = False"],[],c,"class","frozen dataclass"))
mo=add(Box("mo",1090,L4+250,440,"Money",["cents: int   (floats forbidden, FP-3)","currency: str = 'USD'"],["__add__ / __sub__  (same currency only)","times_rate_bp(bp) -> Money   rounds half up","__str__ -> '$123.45'"],c,"class","frozen value object"))
tf=add(Box("tf",1090,L4+420-0,440,"tax_for(items, j)",[],["-> Money   bundle cremation+urn is taxed as urn"],c,"class","function"))
line(li.cx,li.y+li.h,mo.cx,mo.y,False,"#333",label="price 1")
line(tf.x+60,tf.y,tf.x+60,mo.y+mo.h,True,"#333",label="uses")
poly([(tf.x,tf.y+30),(jur.x+jur.w+110,tf.y+30),(jur.x+jur.w+110,jur.y+jur.h-10),(jur.x+jur.w,jur.y+jur.h-10)],True,"#333","arr","takes Jurisdiction",900,tf.y+22)
mn_i=fixobj(Obj("mn1",1640,L4+70,860,"mn : MinnesotaState",["code = 'US-MN' · parent = None · state_rate = 6875","mn.tax_rate_millibp('cremation') = 0 · mn.tax_rate_millibp('urn') = 6875","persists to ref.jurisdiction (level = state), ref.policy, ref.tax_code"],c))
tc_i=fixobj(Obj("tc1",1640,L4+190,860,"tc : TwinCitiesMetro",["code = 'US-MN-TC' · parent = mn · local_add_on = {'urn': 500, 'memorial': 500}  (illustrative)","tc.tax_rate_millibp('urn') = 6875 + 500 = 7375 · tc.tax_rate_millibp('cremation') = 0","TwinCitiesMetro() with no parent raises ValidationError"],c))
li_i=fixobj(Obj("li1",1640,L4+310,860,"line1 : LineItem",["description = 'bundle' · kind = 'cremation' · bundled_with_urn = True","price = Money(cents=30000, currency='USD')   → str = '$300.00'","tax_for([line1], mn) = Money(2063) = $20.63   (30000 × 6875 / 100000, half up)"],c))
inst_far(mn_i,mn,0); inst_far(tc_i,tc,-12); 
poly([(li_i.x,li_i.cy),(1610-24,li_i.cy),(1610-24,li.cy),(li.x+li.w,li.cy)],True,"#888","arr")
poly([(tc_i.x+430,tc_i.y+tc_i.h),(tc_i.x+430,mn_i.y+mn_i.h+0)],False,"#333","arr")
# ---------- Lane 5: records, ledgers
L5=L4+590; lane(L5,610,"5. Visit records, controlled substances, inventory, scheduling and retry","#d81b60","Value and record classes with business rules (visit.py, controlled_substances.py, inventory.py, scheduling.py, retry.py). Immutable where the rule says so.")
c="#d81b60"
vi=add(Box("vi",40,L5+70,400,"Visit",["visit_id: str","consent_signed: bool = False","death_confirmed: bool = False"],["require_consent()  fail closed","release_remains()  needs death_confirmed"],c,"class","@dataclass"))
mr=add(Box("mr",500,L5+70,440,"MedicalRecord",["visit_id: str","text: str · signed_by: str|None · signed_at","addenda: list[(utc, author_id, text)]"],["edit(new_text)  ComplianceError if signed","sign(author_id)  not when empty","add_addendum(author_id, text)  signed only"],c,"class","@dataclass · lock on sign"))
line(vi.x+vi.w,vi.y+50,mr.x,vi.y+50,False,"#333",label="1 — 0..1",lx=(vi.x+vi.w+mr.x)/2)
cn=add(Box("cn",1000,L5+70,430,"Container",["container_id: str","balance_ul: int   (microlitres)","ledger: list[UseEntry]   append-only","locked: bool = False"],["record_use(e)  consent, sum, balance checks","reconcile(counted_ul)  variance → lock + DiscrepancyError"],c,"class","@dataclass"))
ue=add(Box("ue",1000,L5+310,430,"UseEntry",["patient_id: str","volume_drawn_ul = administered + wasted","consent_signed: bool · witness_id: str"],[],c,"class","frozen dataclass"))
paths.append(f'<path d="M{cn.cx} {cn.y+cn.h+14} L{cn.cx} {ue.y}" stroke="#333" stroke-width="1.3" fill="none"/><path d="M{cn.cx} {cn.y+cn.h} L{cn.cx-6} {cn.y+cn.h+7} L{cn.cx} {cn.y+cn.h+14} L{cn.cx+6} {cn.y+cn.h+7} Z" fill="#333"/>')
paths.append(f'<text x="{cn.cx+10}" y="{ue.y-12}" class="lb">1 owns 0..* ledger</text>')
ap=add(Box("ap",40,L5+260,400,"Appointment",["appointment_id: str","case_ready: bool · payment_secured: bool","machine: StateMachine"],["held→scheduled needs case_ready","scheduled→confirmed needs payment"],c,"class","@dataclass"))
lo=add(Box("lo",500,L5+260,440,"Lot",["lot_number: str","quantity: Decimal · expiry: date|None","quarantined: bool"],["pick_fefo(lots, needed, today)  non-expired, earliest first","needs_reorder(on_hand, reorder_point, on_order)"],c,"class","frozen dataclass + functions"))
rt=add(Box("rt",40,L5+450,400,"call_with_retry(fn, attempts, sleep, dead_letter, key)",[],["delay = base · 2^n; only IntegrationError retried","last failure → dead_letter {key, error_code}"],c,"class","function"))
ev=add(Box("ev",500,L5+450,440,"evening_readiness(open_items)",[],["raises GateBlockedError listing every open item"],c,"class","function"))
v1=fixobj(Obj("v1",1640,L5+70,860,"v1 : Visit  ·  rec1 : MedicalRecord",["v1 = Visit('v1', consent_signed=True, death_confirmed=True)","rec1 = MedicalRecord('v1', text='…', signed_by='vet-3')  →  edit() now raises ComplianceError","rec1.add_addendum('vet-3', 'correction')  → addenda grows (append-only)","persists to visit.visit, visit.medical_record, visit.medical_record_addendum"],c))
k1=fixobj(Obj("k1",1640,L5+210,860,"k : Container  ·  e1 : UseEntry",["k = Container('k', balance_ul=100000)   e1 = UseEntry(drawn 5000 = 4000 + 1000)","k.record_use(e1) → balance_ul = 95000 · ledger = [e1]","k.reconcile(94000) → locked = True, raises DiscrepancyError","persists to cs.container, cs.use_entry, cs.reconciliation, cs.discrepancy"],c))
a1=fixobj(Obj("a1",1640,L5+360,860,"appt1 : Appointment  ·  lots",["appt1 = Appointment('a1')  → machine.state = 'offered'  (own StateMachine instance)","persists to sched.appointment","lots = [Lot('A',5,2027-01-01), Lot('B',5,2027-03-01), Lot('Q',9,quarantined), Lot('X',9,expired)]","pick_fefo(lots, 8, 2026-12-04) → [('A',5), ('B',3)]   persists to inv.lot, inv.stock_movement"],c))
inst_far(v1,vi,0); inst_far(k1,cn,-12); inst_far(a1,ap,-24)
# ---------- Lane 6: mapping
L6=L5+630
rows=[("Case / IntakeCase","casework.case_file, rfs_checklist, case_task, case_state_history"),("AftercareCase","custody.aftercare_case, aftercare_gate, aftercare_state_history, custody_event"),("StateMachine.history","*_state_history tables (append-only)"),("Visit / MedicalRecord","visit.visit, medical_record, medical_record_addendum, consent_record"),("Container / UseEntry","cs.container, use_entry, reconciliation, discrepancy, loss_report"),("Jurisdiction family","ref.jurisdiction (state→metro tree), ref.policy, ref.tax_code"),("Money / LineItem","*_cents columns (bigint) on fin.quote_line, invoice_line, payment, refund"),("Device","platform.device"),("Lot / Appointment","inv.lot, stock_movement · sched.appointment, route_stop"),("Errors","not persisted · logged without PHI to platform.integration_log / audit_log")]
lane(L6,60+len(rows)*24+20,"6. Where each class is stored (class → schema tables)","#546e7a","Pairs this diagram with the database schema diagram. Class names on the left; tables on the right.",False)
els.append(f'<line x1="1600" x2="1600" y1="{L6}" y2="{L6}"/>')
for i,(a,b) in enumerate(rows):
    y=L6+74+i*24
    els.append(f'<text x="60" y="{y}" class="cnm" font-size="13">{e(a)}</text><text x="420" y="{y}" class="m">{e(b)}</text>')
H=L6+60+len(rows)*24+60
legend=f'''<g transform="translate(1660,66)" class="lg">
<text class="sub" x="0" y="0" font-weight="bold">Legend</text>
<path d="M0 18 h34" stroke="#333" stroke-width="1.4"/><path d="M52 18 L34 11 L34 25 Z" fill="#fff" stroke="#333" stroke-width="1.4"/>
<text x="70" y="22" class="sub">inheritance (child to parent, triangle at parent)</text>
<path d="M0 46 h40" stroke="#333" stroke-width="1.3"/><path d="M34 46 l9 -5 l9 5 l-9 5 z" fill="#333"/><text x="70" y="50" class="sub">composition (owner holds the part)</text>
<path d="M0 70 h40" stroke="#888" stroke-dasharray="6 4" stroke-width="1.3" marker-end="url(#arr)"/><text x="70" y="74" class="sub">instance of (object to its class)</text>
<text x="0" y="98" class="sub">Italic title = abstract class · rounded boxes = example instances</text>
<text x="420" y="22" class="sub">Source: einstein/src/einstein/*.py (13 modules, 29 passing tests)</text>
<text x="420" y="46" class="sub">Instance values come from the unit tests or are marked illustrative.</text>
</g>'''
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Arial, Helvetica, sans-serif">
<style>.cnm{{font:bold 14px Arial;fill:#111}}.ital{{font-style:italic}}.onm{{font:bold 13px Arial;fill:#111}}.st{{font:11px Arial;fill:#555}}.m{{font:11.5px Consolas,Menlo,monospace;fill:#222}}.lt{{font:bold 18px Arial}}.sub{{font:12px Arial;fill:#444}}.lb{{font:11px Arial;fill:#333}}.title{{font:bold 28px Arial;fill:#2d1b4e}}</style>
<defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="#555"/></marker></defs>
<rect width="100%" height="100%" fill="#fafafa"/>
<text x="40" y="44" class="title">Einstein object architecture — classes, parents, children and instances</text>
<text x="40" y="68" class="sub">Python 3.12 domain core. Six families, one page: scroll to review. Left of the dashed divider: classes. Right: example instances with their values.</text>
{legend}
{"".join(els)}{"".join(paths)}{"".join(b.svg() for b in boxes)}{"".join(o.svg() for o in OBJS)}</svg>'''

open('diagrams/Einstein-Object-Architecture.svg','w').write(svg);print(W,H)
