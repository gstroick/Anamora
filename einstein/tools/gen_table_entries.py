"""Add a table-level entry (purpose, keys, relationships, integrity rules) for every table to docs/Data-Dictionary.md.
Inputs : db/schema.json, db/02_integrity.sql, docs/Data-Dictionary.md (column tables)
Output : docs/Data-Dictionary.md rewritten with a table index and a table entry under each '### schema.table' heading. Idempotent."""
import json, re, collections
P = {
"party.authorized_representative":"Person other than the client (co-owner or representative) authorized to act for the pet, with email, role and SMS willingness.",
"party.authorized_representative_phone":"Phone number of an authorized representative with its identifier (Home, Mobile, Work, Other) and a primary flag.",
"party.client_comm_pref":"Client choice, per channel (email or SMS) and message type, of what Anamora may send.",
"party.client_phone":"Client phone number with its identifier (Home, Mobile, Work, Other) and a primary flag; one primary per client.",
"party.patient_breed":"Breed of a pet: a primary breed and an optional second breed; Unknown is the default.",
"party.veterinarian":"Referral veterinarian directory entry (name, clinic, contact), selectable at intake or added by the care coordinator.",
"ref.appointment_type":"List of schedulable services (Euthanasia, Aftercare Delivery).",
"ref.breed":"Breed list per species, including Unknown; loaded from provided tables.",
"ref.sex":"List of pet sex values (Female, Male).",
"ref.species":"List of species (Canine, Feline).",
"sched.shift":"Working hours, regular or on-call, drawn by Operations for a role (field team, care coordinator, operations or aftercare) at an office.",
"sched.shift_date":"A date on which a shift applies.",
"sched.shift_assignment":"A field team or staff member placed on a shift for one date.",
"sched.service_team":"Anamora service team (for example Aster, Birch, Cedar) with its display color for the schedule.",
"casework.case_file":"Intake case file for one family and pet; holds state, owner, next action and the seven Ready for Service flags.",
"casework.case_state_history":"Append-only log of every case state change with actor, time and reason.",
"casework.case_task":"Task on a case, with owner and due time; a task can block Ready for Service.",
"casework.contact_log":"Each call, text or email attempt to or from the family, and whether it connected.",
"casework.intake_data_point":"Individual intake facts (code, category, value, source) with a status and a blocks-progress flag.",
"casework.records_request":"Request for the pet's records from a referring clinic, from authorization to receipt.",
"casework.rfs_checklist":"Ready for Service checklist item per case: satisfied, who verified and when.",
"casework.safety_review":"Safety review of reported facts (for example a bite or access risk) with disposition and conditions.",
"casework.vet_review":"Clinical question put to a veterinarian during intake, with urgency and decision.",
"comms.complaint":"Complaint or concern from any source, with owner, resolution and a hold on surveys.",
"comms.message":"Outbound or inbound message record (channel, template, provider id, delivery status); body is stored by reference.",
"comms.survey":"One survey instance sent for a case, with hashed access token, schedule and completion times.",
"comms.survey_question":"Question within a survey template, with position, kind and topic.",
"comms.survey_response":"Answer (score or text) to one question of one survey.",
"comms.survey_template":"Versioned survey template with send delay and active flag.",
"cs.container":"Controlled-substance container (vial or bottle) with lot, expiry, balance, holder and DEA receiving references.",
"cs.destruction":"Destruction of controlled-substance quantity, with method, witness and DEA Form 41 reference.",
"cs.discrepancy":"Open discrepancy found at reconciliation, with facts, escalation and resolution.",
"cs.drug_product":"Drug catalogue entry: schedule, concentration, NDC and storage temperature range.",
"cs.field_transfer":"Daily transfer of a container to a veterinarian's vehicle, with starting balance, signed acceptance and return balance.",
"cs.inventory_count":"Header of an open- or close-of-business controlled-substance count, with counter and witness.",
"cs.inventory_count_line":"Counted versus book quantity for one container in a count.",
"cs.loss_report":"Loss or theft report with circumstances and DEA, police and Board of Pharmacy notifications.",
"cs.reconciliation":"End-of-day reconciliation of expected versus physical balance with the variance.",
"cs.storage_area":"Approved controlled-substance or temperature-controlled storage area, with approved temperature range.",
"cs.temperature_excursion":"Period a storage area was outside its approved range, with peak, cause and disposition of affected containers.",
"cs.temperature_reading":"Time-stamped temperature and humidity reading from a logger device.",
"cs.use_entry":"Append-only ledger line for each draw, administration and waste, with running balance, witness and consent link.",
"custody.aftercare_case":"Aftercare case for one pet: current state (18 states), disposition plan, hold and hand-off acceptance.",
"custody.aftercare_gate":"Aftercare gate passed (number, who, when, evidence), including conditional passes.",
"custody.aftercare_state_history":"Append-only log of aftercare state changes with actor and reason.",
"custody.clinic_notification":"Notification sent to the referring clinic about the case outcome.",
"custody.crematory_transfer":"Hand-off of remains to a crematory on a route, with receipt reference and package condition.",
"custody.crematory_transfer_item":"One custody tag within a crematory transfer, with acceptance and completion references.",
"custody.custody_event":"Append-only chain-of-custody event for a tag: who, verified by, where, when, how.",
"custody.custody_tag":"Custody tag (code, business date, case, patient, cremation type) issued to travel with the remains.",
"custody.memorial_item":"Memorial item for an aftercare case (type, engraving, quality check), linked to inventory and price.",
"custody.release_record":"Return of remains to the family: recipient, identity check, signature and tag match.",
"custody.return_appointment":"Scheduled return of remains (delivery or pick-up) with window, assignee and status.",
"custody.storage_location":"Place where remains are held (storage area or vehicle) for custody movements.",
"fin.accounting_sync":"Status and retry log for syncing an entity to the accounting system.",
"fin.invoice":"Invoice for a case with subtotal, tax, adjustments and amount due in cents.",
"fin.invoice_line":"Invoice line with quantity, unit price, tax code and tax.",
"fin.payment":"Payment against an invoice, with Stripe references, collector device and idempotency key.",
"fin.payment_exception":"Approved exception to payment rules (kind, amount, approver authority, reason).",
"fin.price_item":"Price list entry per jurisdiction with SKU, tax code and effective dates.",
"fin.quote":"Versioned quote for a case with total, tax, mandatory-fee disclosure and acceptance.",
"fin.quote_line":"Quote line, optional or bundled, with price and tax.",
"fin.refund":"Refund against a payment, with approver and Stripe reference.",
"hr.office":"Anamora office address and phone number.",
"hr.office_service_area":"County, city or neighborhood an office supports.",
"hr.employee_phone":"Staff phone numbers.",
"hr.vet_licensure":"Veterinary credential and the state it is licensed in.",
"hr.dea_registration":"DEA license control number for a veterinarian.",
"sched.service_team_area":"Service area covered by a field team.",
"hr.availability":"Employee availability or time-off window.",
"hr.credential":"Employee license or registration (type, jurisdiction, encrypted identifier, expiry, verification).",
"hr.employee":"Employee record linked to the identity provider; contact details and employment dates.",
"hr.employee_role":"Role granted to an employee with grant and revoke times (drives access control).",
"inv.cycle_count":"Scheduled inventory cycle count with counter and approver.",
"inv.cycle_count_line":"Expected, counted and variance quantity per item and lot in a cycle count.",
"inv.daily_readiness":"Evening readiness check for tomorrow's vehicle: route, kits, vehicle, paperwork, sanitation and exceptions.",
"inv.item":"Inventory item with SKU, unit cost, lot tracking, reorder point, par level and default supplier.",
"inv.kit":"Visit kit built for an appointment, with bag size and special-request items.",
"inv.kit_line":"Item and quantity within a kit.",
"inv.lot":"Lot of an item with lot number, expiry and quarantine flag.",
"inv.po_line":"Purchase-order line with ordered and received quantity and unit cost.",
"inv.purchase_order":"Purchase order to a supplier with status, approver and expected date.",
"inv.receipt":"Receipt of goods against a PO line into a lot, linked to a controlled-substance container when applicable.",
"inv.stock_balance":"Current quantity per item, location and lot.",
"inv.stock_location":"Stock location (shelf, room or vehicle).",
"inv.stock_movement":"Ledger of stock movements between locations or to a visit, with type, quantity and mover.",
"party.address":"Service or billing address with access notes, pet location, safety notes and encrypted access code.",
"party.client":"Client (pet owner) contact record with channel preferences and consent times; supports anonymization.",
"party.clinic_contact":"Named contact at a referring clinic.",
"party.crematory_partner":"Crematory partner with license reference and integration mode.",
"party.patient":"Pet (patient) record: species, breed, weight, mobility and behavior notes, microchip and regular clinic.",
"party.referring_clinic":"Referring veterinary clinic with contact and relationship notes.",
"party.supplier":"Supplier, including whether it is DEA registered, with accounting vendor id.",
"platform.audit_log":"Append-only, hash-chained audit trail of actions with before and after data.",
"platform.device":"Registered phone or tablet or printer with capabilities, versions and remote-wipe time.",
"platform.document":"Stored document reference (storage key, SHA-256, type) with retention date.",
"platform.integration_log":"Log of calls to external systems with status and error code; no PHI.",
"platform.outbox_event":"Transactional outbox event waiting to be published to integrations.",
"platform.privacy_request":"Client privacy request (access, deletion) with due date, outcome and legal hold.",
"platform.report_snapshot":"Frozen report output for a period, for reproducible management and compliance reports.",
"platform.stripe_webhook_event":"Stripe webhook event id, used to process each event once.",
"platform.sync_conflict":"Offline sync conflict with both versions kept until a person resolves it.",
"ref.jurisdiction":"Tree of jurisdictions (country, state, metro, county) via parent id.",
"ref.policy":"Dated, approved policy rule per jurisdiction (value as JSON with citation).",
"ref.service_area_zip":"ZIP codes within a service region, with county.",
"ref.service_region":"Service region with launch date and active flag.",
"ref.tax_code":"Tax code and rate in basis points per jurisdiction with effective dates.",
"sched.appointment":"Appointment window with status, hold expiry and conditions.",
"sched.route":"Daily route for a team with draft and approval and optimizer version.",
"sched.route_stop":"Ordered stop on a route with planned and actual times and override reason.",
"sched.team":"Daily team: Guide, veterinarian and vehicle for a service date.",
"sched.vehicle":"Service vehicle with encrypted plate, locked controlled-substance storage and temperature logger flags.",
"visit.consent_record":"Signed consent with template version, signer, authority check, signature image and witness.",
"visit.escalation":"Escalation raised during a visit to the Medical Director, with guidance and resolution.",
"visit.guide_note":"Guide's note on memorial activities, family notes and pauses completed.",
"visit.incident_report":"Incident report for a visit or case, with escalation and closure.",
"visit.medical_record":"Clinical record for the visit; locks when signed (changes then use addenda).",
"visit.medical_record_addendum":"Append-only addendum to a signed medical record.",
"visit.medication_administration":"Medication given during the visit, linked to the controlled-substance use entry.",
"visit.records_release":"Request to release the medical record, with due date and release time.",
"visit.visit":"In-home visit with arrival and departure, participants, offline capture and sync time.",
}
d=json.load(open('db/schema.json'))
pks=collections.defaultdict(list); 
for r in d["pks"]:
    if r["s"]!="pg_catalog": pks[f"{r['s']}.{r['t']}"].append(r["c"])
out_=collections.defaultdict(set); in_=collections.defaultdict(set); ncols=collections.Counter()
for r in d['cols']: ncols[f"{r['s']}.{r['t']}"]+=1
for r in d['fks']:
    a=f"{r['s']}.{r['t']}"; b=f"{r['rs']}.{r['rt']}"
    if a!=b: out_[a].add(b); in_[b].add(a)
sql=open('db/02_integrity.sql').read()
appendonly={m for m in re.findall(r"ON ([a-z_]+\.[a-z_]+) FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation",sql)}
special={"visit.medical_record":"Locked once signed (trigger `trg_med_record_lock`); later changes are addenda.","casework.case_file":"State changes are written to `casework.case_state_history` by trigger `trg_case_state`."}
tabs=[k for k in P]
assert len(tabs)==121 and set(tabs)==set(pks), (len(tabs), set(pks)^set(tabs))
md=open('docs/Data-Dictionary.md').read()
md=re.sub(r"\n<!-- TABLE-ENTRY:BEGIN -->.*?<!-- TABLE-ENTRY:END -->\n","\n",md,flags=re.S)
def entry(k):
    s=[f"<!-- TABLE-ENTRY:BEGIN -->",f"**Purpose.** {P[k]}","",
       f"- **Primary key:** {', '.join('`'+c+'`' for c in pks[k])}  ·  **Columns:** {ncols[k]}",
       f"- **References:** {', '.join('`'+x+'`' for x in sorted(out_[k])) or 'none outside itself'}",
       f"- **Referenced by:** {', '.join('`'+x+'`' for x in sorted(in_[k])) or 'none'}"]
    if k in appendonly: s.append("- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.")
    if k in special: s.append("- **Integrity:** "+special[k])
    s.append("<!-- TABLE-ENTRY:END -->"); return "\n".join(s)+"\n"
for k in tabs:
    pat=re.compile(r"(### "+re.escape(k)+r"\n\n)")
    assert pat.search(md),k
    md=pat.sub(lambda m:m.group(1)+entry(k)+"\n",md,count=1)
# index
md=re.sub(r"\n## Table index\n.*?(?=\n## Schema )","\n",md,flags=re.S)
idx=["\n## Table index\n","| Table | Purpose | Columns |","|---|---|---|"]+[f"| `{k}` | {P[k]} | {ncols[k]} |" for k in sorted(tabs)]+["\nEach table below carries an entry (purpose, keys, relationships, integrity rules) followed by its column list. The diagrams `diagrams/Einstein-Database-Schema.svg` and `diagrams/Einstein-Object-Architecture.svg` show the same design visually.\n"]
head,rest=md.split("\n## Schema ",1)
md=head+"\n".join(idx)+"\n## Schema "+rest
open('docs/Data-Dictionary.md','w').write(md)
print("entries",md.count("TABLE-ENTRY:BEGIN"),"appendonly",sorted(appendonly))
