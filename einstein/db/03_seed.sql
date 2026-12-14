-- Seed: Minnesota Twin Cities release-1 reference data (values are placeholders pending Anamora/counsel approval)
INSERT INTO ref.jurisdiction(code,level,name,parent_id) VALUES ('US','country','United States',NULL);
INSERT INTO ref.jurisdiction(code,level,name,parent_id) SELECT 'US-MN','state','Minnesota',jurisdiction_id FROM ref.jurisdiction WHERE code='US';
INSERT INTO ref.jurisdiction(code,level,name,parent_id) SELECT c.code,'county',c.name,j.jurisdiction_id FROM (VALUES
 ('US-MN-HENNEPIN','Hennepin County'),('US-MN-RAMSEY','Ramsey County'),('US-MN-DAKOTA','Dakota County'),
 ('US-MN-ANOKA','Anoka County'),('US-MN-WASHINGTON','Washington County'),('US-MN-SCOTT','Scott County'),('US-MN-CARVER','Carver County')) c(code,name)
 CROSS JOIN ref.jurisdiction j WHERE j.code='US-MN';
INSERT INTO ref.jurisdiction(code,level,name,parent_id) SELECT 'MN-TWINCITIES','service_region','Twin Cities Metro',jurisdiction_id FROM ref.jurisdiction WHERE code='US-MN';
INSERT INTO ref.service_region(jurisdiction_id,name,is_active) SELECT jurisdiction_id,'Twin Cities Metro',true FROM ref.jurisdiction WHERE code='MN-TWINCITIES';
-- Tax codes per Minnesota DOR guidance (rates are placeholders; confirm statewide + local rate by address)
INSERT INTO ref.tax_code(code,jurisdiction_id,rate_bps,is_taxable,effective_from,description)
SELECT v.code, j.jurisdiction_id, v.bps, v.tx, DATE '2026-01-01', v.d FROM ref.jurisdiction j,
 (VALUES ('NONTAX_CREMATION',0,false,'Pet cremation fee: not taxable'),
         ('NONTAX_VET_SERVICE',0,false,'Separately stated veterinary service: not taxable'),
         ('TAX_URN',687,true,'Urns and containers: taxable (placeholder 6.875%)'),
         ('TAX_GOODS',687,true,'Pet supplies / memorial goods: taxable (placeholder 6.875%)')) v(code,bps,tx,d)
WHERE j.code='US-MN';
INSERT INTO ref.policy(jurisdiction_id,policy_type,policy_key,value,effective_from,source_citation)
SELECT jurisdiction_id,'payment_gate','ready_for_service','{"require_payment_or_exception": true}'::jsonb,DATE '2026-06-01','Intake Manual sec. 32; open issue OI-1' FROM ref.jurisdiction WHERE code='US-MN';
INSERT INTO ref.policy(jurisdiction_id,policy_type,policy_key,value,effective_from,source_citation)
SELECT jurisdiction_id,'retention','medical_record','{"years_after_last_visit": 3}'::jsonb,DATE '2026-01-01','Minn. R. 9100.0800 subp. 4' FROM ref.jurisdiction WHERE code='US-MN';
INSERT INTO ref.policy(jurisdiction_id,policy_type,policy_key,value,effective_from,source_citation)
SELECT jurisdiction_id,'retention','controlled_substance_records','{"years": 2}'::jsonb,DATE '2026-01-01','DEA Practitioner Manual (21 CFR 1304.04)' FROM ref.jurisdiction WHERE code='US-MN';
INSERT INTO ref.policy(jurisdiction_id,policy_type,policy_key,value,effective_from,source_citation)
SELECT jurisdiction_id,'survey','send_delay_days','{"days": 10, "reminder_days": 5}'::jsonb,DATE '2026-01-01','Requirement SUR-1' FROM ref.jurisdiction WHERE code='US-MN';
INSERT INTO cs.drug_product(name,active_ingredient,schedule,concentration,storage_min_c,storage_max_c)
VALUES ('Euthanasia solution (pentobarbital)','pentobarbital sodium','II','390 mg/mL',20,25);

-- UI capture reference lists (UI-CC-1b, UI-CC-1c). Breed lists are starter values; replace with the supplied breed tables.
INSERT INTO ref.species(species_code,label,sort_order) VALUES ('canine','Canine',1),('feline','Feline',2);
INSERT INTO ref.sex(sex_code,label,sort_order) VALUES ('female','Female',1),('male','Male',2);
INSERT INTO ref.breed(species_code,name,is_unknown) VALUES ('canine','Unknown',true),('feline','Unknown',true);
INSERT INTO ref.appointment_type(type_code,label,default_minutes) VALUES ('euthanasia','Euthanasia',60),('aftercare_delivery','Aftercare Delivery',30);
