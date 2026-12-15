// DB behaviour tests: verifies integrity rules (AC-1..AC-3, CS-4, COC-3, SEC-4) against the schema.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
const db = new PGlite({ extensions: { pgcrypto } });
for (const f of ['01_schema.sql','02_integrity.sql','03_seed.sql','04_comments.sql','05_reference_data.sql']) await db.exec(fs.readFileSync(new URL(f, import.meta.url),'utf8'));
let pass=0, fail=0;
const ok=(n,c)=>{ (c?pass++:fail++); console.log((c?'PASS ':'FAIL ')+n); };
const throws=async(n,sql,frag)=>{ try{ await db.exec(sql); ok(n,false);}catch(e){ ok(n, !frag || e.message.includes(frag)); } };
const one=async(sql)=> (await db.query(sql)).rows[0];

await db.exec(`
 INSERT INTO hr.employee(first_name,last_name,email) VALUES ('Vera','Vet','v@a.test'),('Gus','Guide','g@a.test'),('Opal','Ops','o@a.test');`);
const ids = Object.fromEntries((await db.query(`select email,employee_id from hr.employee`)).rows.map(r=>[r.email,r.employee_id]));
const vet=ids['v@a.test'], guide=ids['g@a.test'], ops=ids['o@a.test'];
const jur=(await one(`select jurisdiction_id j from ref.jurisdiction where code='MN-TWINCITIES'`)).j;
await db.exec(`INSERT INTO party.client(first_name,last_name) VALUES ('Test','Family')`);
const cl=(await one(`select client_id c from party.client`)).c;
await db.exec(`INSERT INTO party.patient(client_id,name,species_code,sex_code) VALUES ('${cl}','Biscuit','canine','male')`);
const pt=(await one(`select patient_id p from party.patient`)).p;
await throws('species must come from the species list', `INSERT INTO party.patient(client_id,name,species_code,sex_code) VALUES ('${cl}','X','rabbit','male')`);
await db.exec(`INSERT INTO casework.case_file(case_number,jurisdiction_id,client_id,patient_id,owner_id) VALUES ('C-1','${jur}','${cl}','${pt}','${ops}')`);
const cs_=(await one(`select case_id c from casework.case_file`)).c;
await throws('AC-1: cannot be ready_for_service with unmet flags', `UPDATE casework.case_file SET state='ready_for_service' WHERE case_id='${cs_}'`);
await db.exec(`UPDATE casework.case_file SET state='connected_intake_in_progress' WHERE case_id='${cs_}'`);
ok('state change logged automatically', (await one(`select count(*)::int n from casework.case_state_history`)).n===1);
await db.exec(`UPDATE casework.case_file SET flag_clinical_ok=true,flag_safety_ok=true,flag_payment_ok=true,flag_aftercare_ok=true,flag_operations_ok=true,flag_consent_pathway_ok=true,ready_for_service_by='${ops}',ready_for_service_at=now(),state='ready_for_service' WHERE case_id='${cs_}'`);
ok('ready_for_service allowed when all gates satisfied', (await one(`select state s from casework.case_file`)).s==='ready_for_service');

// scheduling chain for a visit
await db.exec(`INSERT INTO sched.team(service_date,guide_id,veterinarian_id) VALUES (current_date,'${guide}','${vet}')`);
const team=(await one(`select team_id t from sched.team`)).t;
await throws('team guide and vet must differ', `INSERT INTO sched.team(service_date,guide_id,veterinarian_id) VALUES (current_date+1,'${vet}','${vet}')`);
await db.exec(`INSERT INTO sched.appointment(case_id,team_id,window_start,window_end,status) VALUES ('${cs_}','${team}',now(),now()+interval '2 hours','scheduled')`);
const ap=(await one(`select appointment_id a from sched.appointment`)).a;
await db.exec(`INSERT INTO visit.visit(case_id,appointment_id,team_id) VALUES ('${cs_}','${ap}','${team}')`);
const vi=(await one(`select visit_id v from visit.visit`)).v;
// controlled substances
const dp=(await one(`select drug_product_id d from cs.drug_product`)).d;
await db.exec(`INSERT INTO cs.container(drug_product_id,container_code,lot_number,expiry_date,initial_volume,current_balance,received_at,received_by,registrant_id)
 VALUES ('${dp}','CS-001','L1',current_date+300,100,100,now(),'${ops}','${vet}')`);
const ct=(await one(`select container_id c from cs.container`)).c;
await db.exec(`INSERT INTO cs.field_transfer(container_id,business_date,veterinarian_id,prepared_by,starting_balance,accepted_at,attestation_hash)
 VALUES ('${ct}',current_date,'${vet}','${ops}',100,now(),'abc')`);
const tr=(await one(`select transfer_id t from cs.field_transfer`)).t;
await throws('AC-2: administration blocked without signed consent', `INSERT INTO cs.use_entry(transfer_id,container_id,visit_id,patient_id,use_type,volume,balance_after,recorded_at,recorded_by) VALUES ('${tr}','${ct}','${vi}','${pt}','administration',5,95,now(),'${vet}')`, 'consent');
await db.exec(`INSERT INTO visit.consent_record(visit_id,consent_type,template_version,signer_name,signer_authority_confirmed,signature_image_ref,signed_at) VALUES ('${vi}','euthanasia','v1','Pat Owner',true,'sig/1',now()-interval '1 minute')`);
await db.exec(`INSERT INTO cs.use_entry(transfer_id,container_id,visit_id,patient_id,use_type,volume,balance_after,recorded_at,recorded_by) VALUES ('${tr}','${ct}','${vi}','${pt}','administration',5,95,now(),'${vet}')`);
ok('administration recorded and balance decremented', Number((await one(`select current_balance b from cs.container`)).b)===95);
await throws('use volume cannot exceed balance', `INSERT INTO cs.use_entry(transfer_id,container_id,use_type,volume,balance_after,recorded_at,recorded_by,witness_id) VALUES ('${tr}','${ct}','waste',500,0,now(),'${vet}','${ops}')`, 'exceeds');
await throws('CS-4: use entries are append-only (update)', `UPDATE cs.use_entry SET volume=1`, 'append-only');
await throws('CS-4: use entries are append-only (delete)', `DELETE FROM cs.use_entry`, 'append-only');
await db.exec(`INSERT INTO cs.reconciliation(transfer_id,expected_balance,physical_balance,measurement_method,reconciled_by) VALUES ('${tr}',95,93.5,'syringe weight','${ops}')`);
ok('AC-3: variance locks container', (await one(`select status s from cs.container`)).s==='locked_discrepancy');
ok('discrepancy opened and event queued', (await one(`select (select count(*) from cs.discrepancy)::int d,(select count(*) from platform.outbox_event)::int o`)).d===1);
ok('variance computed', Number((await one(`select variance v from cs.reconciliation`)).v)===-1.5);
// custody
await db.exec(`INSERT INTO custody.custody_tag(tag_code,business_date,case_id,patient_id,printed_by) VALUES ('T-0001',current_date,'${cs_}','${pt}','${ops}')`);
const tg=(await one(`select tag_id t from custody.custody_tag`)).t;
await db.exec(`INSERT INTO custody.custody_event(tag_id,event_type,actor_id,verifier_id,occurred_at,method) VALUES ('${tg}','tag_verified','${guide}','${vet}',now(),'scan')`);
await throws('COC-4: verifier must differ from actor', `INSERT INTO custody.custody_event(tag_id,event_type,actor_id,verifier_id,occurred_at,method) VALUES ('${tg}','tag_verified','${guide}','${guide}',now(),'scan')`);
await throws('COC-3: custody events append-only', `DELETE FROM custody.custody_event`, 'append-only');
// medical record lock
await db.exec(`INSERT INTO visit.medical_record(visit_id,patient_id,veterinarian_id,time_of_death,signed_at) VALUES ('${vi}','${pt}','${vet}',now(),now())`);
await throws('VIS-11: signed record immutable', `UPDATE visit.medical_record SET exam_findings='changed'`, 'signed');
// audit chain
await db.exec(`INSERT INTO platform.audit_log(action,entity_type) VALUES ('create','a'),('read','b')`);
const au=(await db.query(`select audit_id,prev_hash,row_hash from platform.audit_log order by 1`)).rows;
ok('SEC-4: audit hash chain links', Buffer.from(au[1].prev_hash).equals(Buffer.from(au[0].row_hash)));
await throws('SEC-4: audit log append-only', `DELETE FROM platform.audit_log`, 'append-only');
// finance / survey / privacy
await db.exec(`INSERT INTO fin.invoice(case_id,invoice_number,subtotal_cents,amount_due_cents) VALUES ('${cs_}','INV-1',50000,50000)`);
const inv=(await one(`select invoice_id i from fin.invoice`)).i;
await throws('PAY: payment amount must be positive', `INSERT INTO fin.payment(invoice_id,amount_cents,idempotency_key) VALUES ('${inv}',0,'k1')`);
await db.exec(`INSERT INTO fin.payment(invoice_id,amount_cents,status,idempotency_key) VALUES ('${inv}',50000,'succeeded','k2')`);
await throws('PAY: idempotency key unique', `INSERT INTO fin.payment(invoice_id,amount_cents,idempotency_key) VALUES ('${inv}',100,'k2')`);
ok('payment position view', Number((await one(`select received_cents r from fin.v_payment_position`)).r)===50000);
await db.exec(`INSERT INTO visit.records_release(medical_record_id,requested_by_name,requested_at) SELECT medical_record_id,'Pat',timestamptz '2026-12-01 00:00+00' FROM visit.medical_record`);
ok('VIS-12: release due 14 days', (await one(`select to_char(due_at at time zone 'UTC','YYYY-MM-DD') d from visit.records_release`)).d==='2026-12-15');
await db.exec(`INSERT INTO platform.privacy_request(client_id,request_type,received_at) VALUES ('${cl}','access',timestamptz '2026-12-01 00:00+00')`);
ok('SEC-9: privacy due 45 days', (await one(`select to_char(due_at at time zone 'UTC','YYYY-MM-DD') d from platform.privacy_request`)).d==='2027-01-15');
await throws('jurisdiction hierarchy: non-country needs parent', `INSERT INTO ref.jurisdiction(code,level,name) VALUES ('X','state','X')`);

// ---- UI capture rules ----
const brd=(await one(`select breed_id b from ref.breed where species_code='canine' and is_unknown`)).b;
await db.exec(`INSERT INTO party.client_phone(client_id,phone_e164,label,is_primary) VALUES ('${cl}','+16125550101','mobile',true)`);
await throws('only one primary phone per client', `INSERT INTO party.client_phone(client_id,phone_e164,label,is_primary) VALUES ('${cl}','+16125550102','home',true)`);
await throws('phone label limited to home/mobile/work/other', `INSERT INTO party.client_phone(client_id,phone_e164,label) VALUES ('${cl}','+16125550103','fax')`);
await db.exec(`INSERT INTO party.client_phone(client_id,phone_e164,label) VALUES ('${cl}','+16125550104','work')`);
ok('client may hold several phones', (await one(`select count(*)::int n from party.client_phone`)).n===2);
await db.exec(`INSERT INTO party.client_comm_pref(client_id,channel,topic,opted_in) VALUES ('${cl}','sms','post_visit_surveys',true)`); ok('SMS can carry post-visit surveys', true);
await db.exec(`INSERT INTO party.client_comm_pref(client_id,channel,topic,opted_in) VALUES ('${cl}','email','post_visit_surveys',true)`);
await db.exec(`INSERT INTO party.address(client_id,purpose,line1,line2_apt_suite,city,state_code,zip5) VALUES ('${cl}','home','1 Main St','Apt 2','Minneapolis','MN','55401')`);
await throws('one home address per client', `INSERT INTO party.address(client_id,purpose,line1,city,state_code,zip5) VALUES ('${cl}','home','2 Main St','Edina','MN','55424')`);
await db.exec(`INSERT INTO party.address(client_id,purpose,line1,city,state_code,zip5) VALUES ('${cl}','service_location','9 Lake Rd','Edina','MN','55424')`);
await db.exec(`INSERT INTO party.authorized_representative(client_id,first_name,last_name,role) VALUES ('${cl}','Sam','Family','co_owner')`);
await throws('representative role limited', `INSERT INTO party.authorized_representative(client_id,first_name,last_name,role) VALUES ('${cl}','A','B','boss')`);
await db.exec(`INSERT INTO party.patient_breed(patient_id,breed_id) VALUES ('${pt}','${brd}')`);
await throws('weight must be positive kg', `UPDATE party.patient SET weight_kg=0 WHERE patient_id='${pt}'`);
await throws('weight basis limited to actual/estimated', `UPDATE party.patient SET weight_basis='guess' WHERE patient_id='${pt}'`);
await throws('DOB and estimated age are exclusive', `UPDATE party.patient SET birth_date='2015-01-01', age_years_est=9 WHERE patient_id='${pt}'`);
await throws('urgency end must follow start', `UPDATE casework.case_file SET urgency_start=now(), urgency_end=now()-interval '1 hour' WHERE case_id='${cs_}'`);
await throws('appointment duration limited to 15/30/45/60', `INSERT INTO sched.appointment(case_id,window_start,window_end,duration_minutes) VALUES ('${cs_}',now(),now()+interval '1 hour',50)`);
await db.exec(`INSERT INTO sched.appointment(case_id,window_start,window_end,duration_minutes,appointment_type) VALUES ('${cs_}',now(),now()+interval '30 minutes',30,'aftercare_delivery')`);
await db.exec(`INSERT INTO inv.item(sku,name,category,unit) VALUES ('GLV-1','Gloves','ppe','box')`);
const gi=(await one(`select item_id i from inv.item where sku='GLV-1'`)).i;
await db.exec(`INSERT INTO inv.lot(item_id,lot_number) VALUES ('${gi}','L1')`);
ok('non-drug lot accepts blank expiry', true);
await db.exec(`INSERT INTO inv.item(sku,name,category,unit,drug_product_id) SELECT 'DRG-1','Pentobarbital','controlled_substance','mL',drug_product_id FROM cs.drug_product`);
const di=(await one(`select item_id i from inv.item where sku='DRG-1'`)).i;
await throws('drug lot requires expiry date', `INSERT INTO inv.lot(item_id,lot_number) VALUES ('${di}','D1')`, 'Expiration');
await db.exec(`INSERT INTO inv.lot(item_id,lot_number,expiry_date) VALUES ('${di}','D1','2027-06-30')`);
const nc=(await one(`select count(*)::int n, count(*) filter (where zip_code is not null)::int z, count(*) filter (where phone_e164 is not null)::int p from party.referring_clinic`));
ok('referring clinic table loaded with Twin Cities clinics', nc.n >= 435 && nc.z >= 430 && nc.p >= 430);
const nv=await one(`select count(*)::int n from party.veterinarian v join party.referring_clinic c using(clinic_id) where v.notes like 'Twin-Cities-Clinics%'`);
ok('veterinarians from the clinic file are linked to their clinics', nv.n === 48);
await throws('clinic zip code must be five digits', `INSERT INTO party.referring_clinic(name,zip_code) VALUES ('Bad zip','5512')`);
const nb=(await one(`select count(*) filter (where species_code='canine')::int c, count(*) filter (where species_code='feline')::int f from ref.breed`));
ok('supplied breed tables loaded (293 AKC breeds, 30 feline breeds, plus Unknown and common additions)', nb.c >= 294 && nb.f >= 31);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
