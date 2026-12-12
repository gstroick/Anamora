-- =====================================================================
-- Integrity triggers, views.  Run after 01_schema.sql
-- =====================================================================

-- Append-only guard (CS-4, COC-3, SEC-4): UPDATE/DELETE are rejected.
CREATE OR REPLACE FUNCTION platform.forbid_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table %.% is append-only; % is not permitted', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER trg_cs_use_append_only BEFORE UPDATE OR DELETE ON cs.use_entry FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation();
CREATE TRIGGER trg_custody_event_append_only BEFORE UPDATE OR DELETE ON custody.custody_event FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation();
CREATE TRIGGER trg_audit_append_only BEFORE UPDATE OR DELETE ON platform.audit_log FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation();
CREATE TRIGGER trg_case_state_hist_append_only BEFORE UPDATE OR DELETE ON casework.case_state_history FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation();
CREATE TRIGGER trg_aftercare_hist_append_only BEFORE UPDATE OR DELETE ON custody.aftercare_state_history FOR EACH ROW EXECUTE FUNCTION platform.forbid_mutation();

-- Audit hash chain: row_hash = sha256(prev_hash || canonical row text)
CREATE OR REPLACE FUNCTION platform.audit_chain() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prev bytea;
BEGIN
  SELECT row_hash INTO prev FROM platform.audit_log ORDER BY audit_id DESC LIMIT 1;
  NEW.prev_hash := prev;
  NEW.row_hash := digest(coalesce(prev,'\x'::bytea) ||
      convert_to(concat_ws('|', NEW.occurred_at, NEW.actor_id, NEW.action, NEW.entity_type, NEW.entity_id,
                 coalesce(NEW.before_data::text,''), coalesce(NEW.after_data::text,'')), 'UTF8'), 'sha256');
  RETURN NEW;
END $$;
CREATE TRIGGER trg_audit_chain BEFORE INSERT ON platform.audit_log FOR EACH ROW EXECUTE FUNCTION platform.audit_chain();

-- Controlled-substance entry may not exceed container balance and must carry a signed euthanasia consent (AC-2).
CREATE OR REPLACE FUNCTION cs.validate_use_entry() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE bal numeric(9,3); needs_consent boolean;
BEGIN
  SELECT current_balance INTO bal FROM cs.container WHERE container_id = NEW.container_id FOR UPDATE;
  IF bal IS NULL THEN RAISE EXCEPTION 'Unknown container %', NEW.container_id; END IF;
  IF NEW.volume > bal THEN RAISE EXCEPTION 'Use volume % exceeds container balance %', NEW.volume, bal; END IF;
  IF NEW.balance_after <> bal - NEW.volume THEN
    RAISE EXCEPTION 'balance_after % does not equal balance % minus volume %', NEW.balance_after, bal, NEW.volume;
  END IF;
  IF NEW.use_type = 'administration' AND NEW.visit_id IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM visit.consent_record c WHERE c.visit_id = NEW.visit_id
                   AND c.consent_type = 'euthanasia' AND c.signer_authority_confirmed AND c.signed_at <= NEW.recorded_at)
      INTO needs_consent;
    IF NOT needs_consent THEN RAISE EXCEPTION 'No signed euthanasia consent before administration for visit %', NEW.visit_id; END IF;
  END IF;
  UPDATE cs.container SET current_balance = NEW.balance_after WHERE container_id = NEW.container_id;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_cs_validate BEFORE INSERT ON cs.use_entry FOR EACH ROW EXECUTE FUNCTION cs.validate_use_entry();

-- Reconciliation variance <> 0 locks the container and opens a discrepancy (CS-6, AC-3).
CREATE OR REPLACE FUNCTION cs.on_reconciliation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cid uuid;
BEGIN
  IF NEW.physical_balance <> NEW.expected_balance THEN
    SELECT container_id INTO cid FROM cs.field_transfer WHERE transfer_id = NEW.transfer_id;
    UPDATE cs.container SET status = 'locked_discrepancy' WHERE container_id = cid;
    INSERT INTO cs.discrepancy(reconciliation_id, container_id, facts)
      VALUES (NEW.reconciliation_id, cid, format('Expected %s, physical %s', NEW.expected_balance, NEW.physical_balance));
    INSERT INTO platform.outbox_event(aggregate_type, aggregate_id, event_type, payload)
      VALUES ('cs.container', cid, 'cs.discrepancy_opened', jsonb_build_object('reconciliation_id', NEW.reconciliation_id));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_cs_reconciliation AFTER INSERT ON cs.reconciliation FOR EACH ROW EXECUTE FUNCTION cs.on_reconciliation();

-- Signed medical record is immutable except through addenda (VIS-11).
CREATE OR REPLACE FUNCTION visit.lock_signed_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.signed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Medical record % is signed; add an addendum instead', OLD.medical_record_id USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_med_record_lock BEFORE UPDATE ON visit.medical_record FOR EACH ROW EXECUTE FUNCTION visit.lock_signed_record();

-- Case state changes are logged automatically (ARC-10).
CREATE OR REPLACE FUNCTION casework.log_state_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state IS DISTINCT FROM OLD.state THEN
    INSERT INTO casework.case_state_history(case_id, from_state, to_state, changed_by)
      VALUES (NEW.case_id, OLD.state, NEW.state, NULL);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_case_state BEFORE UPDATE ON casework.case_file FOR EACH ROW EXECUTE FUNCTION casework.log_state_change();

-- Expiration dates are required only for drugs; all other inventory may leave expiry blank (OPS-INV).
CREATE OR REPLACE FUNCTION inv.check_lot_expiry() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE is_drug boolean;
BEGIN
  SELECT (drug_product_id IS NOT NULL OR category = 'controlled_substance') INTO is_drug FROM inv.item WHERE item_id = NEW.item_id;
  IF is_drug AND NEW.expiry_date IS NULL THEN
    RAISE EXCEPTION 'Expiration date is required for drug items' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_lot_expiry BEFORE INSERT OR UPDATE ON inv.lot FOR EACH ROW EXECUTE FUNCTION inv.check_lot_expiry();

-- ---- Reporting views (RPT-*) --------------------------------------
CREATE VIEW casework.v_case_pipeline AS               -- RPT-2
SELECT state, count(*) AS cases, min(next_action_due) AS oldest_due
FROM casework.case_file GROUP BY state;

CREATE VIEW cs.v_daily_reconciliation AS              -- RPT-5
SELECT t.business_date, c.container_code, t.starting_balance,
       coalesce(sum(u.volume),0) AS used_or_wasted,
       t.starting_balance - coalesce(sum(u.volume),0) AS expected_return,
       t.returned_balance,
       t.returned_balance - (t.starting_balance - coalesce(sum(u.volume),0)) AS variance
FROM cs.field_transfer t
JOIN cs.container c USING (container_id)
LEFT JOIN cs.use_entry u ON u.transfer_id = t.transfer_id
GROUP BY t.business_date, c.container_code, t.starting_balance, t.returned_balance;

CREATE VIEW custody.v_open_custody AS                 -- RPT-6: last event per tag
SELECT DISTINCT ON (e.tag_id) e.tag_id, t.tag_code, e.event_type, e.occurred_at, e.actor_id
FROM custody.custody_event e JOIN custody.custody_tag t USING (tag_id)
ORDER BY e.tag_id, e.occurred_at DESC;

CREATE VIEW fin.v_payment_position AS                 -- PAY-2
SELECT i.invoice_id, i.case_id, i.amount_due_cents,
       coalesce(sum(p.amount_cents) FILTER (WHERE p.status IN ('succeeded','partially_refunded')),0) AS received_cents,
       coalesce((SELECT sum(r.amount_cents) FROM fin.refund r JOIN fin.payment p2 USING (payment_id) WHERE p2.invoice_id = i.invoice_id),0) AS refunded_cents
FROM fin.invoice i LEFT JOIN fin.payment p USING (invoice_id)
GROUP BY i.invoice_id, i.case_id, i.amount_due_cents;

CREATE VIEW inv.v_reorder_candidates AS               -- INV-3
SELECT i.item_id, i.sku, i.name, i.reorder_point, i.safety_stock,
       coalesce(sum(b.quantity),0) AS on_hand
FROM inv.item i LEFT JOIN inv.stock_balance b USING (item_id)
WHERE i.is_active
GROUP BY i.item_id, i.sku, i.name, i.reorder_point, i.safety_stock
HAVING coalesce(sum(b.quantity),0) <= i.reorder_point;

CREATE VIEW comms.v_survey_coverage AS                -- SUR-4
SELECT date_trunc('month', c.created_at) AS month,
       count(*) FILTER (WHERE a.aftercare_id IS NOT NULL AND a.state='aftercare_complete') AS completed_cases,
       count(s.survey_id) AS surveys_created,
       count(s.sent_at) AS surveys_sent,
       count(s.completed_at) AS surveys_completed
FROM casework.case_file c
LEFT JOIN custody.aftercare_case a ON a.case_id = c.case_id
LEFT JOIN comms.survey s ON s.case_id = c.case_id
GROUP BY 1;

CREATE VIEW cs.v_temperature_out_of_range AS          -- CS-12
SELECT r.reading_id, r.storage_area_id, a.name, r.read_at, r.temp_c, a.approved_min_c, a.approved_max_c
FROM cs.temperature_reading r JOIN cs.storage_area a USING (storage_area_id)
WHERE r.temp_c < a.approved_min_c OR r.temp_c > a.approved_max_c;

-- Due-date setters (VIS-12 two-week release; SEC-9 45-day privacy response)
CREATE OR REPLACE FUNCTION visit.set_release_due() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.due_at := NEW.requested_at + interval '14 days'; RETURN NEW; END $$;
CREATE TRIGGER trg_release_due BEFORE INSERT OR UPDATE OF requested_at ON visit.records_release FOR EACH ROW EXECUTE FUNCTION visit.set_release_due();
CREATE OR REPLACE FUNCTION platform.set_privacy_due() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.due_at := NEW.received_at + interval '45 days'; RETURN NEW; END $$;
CREATE TRIGGER trg_privacy_due BEFORE INSERT OR UPDATE OF received_at ON platform.privacy_request FOR EACH ROW EXECUTE FUNCTION platform.set_privacy_due();
