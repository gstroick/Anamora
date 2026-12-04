# Einstein Data Dictionary

Generated from the validated schema (`db/schema.json`). Columns: name, type, null, key. Includes the 101 tables and 7 reporting views, listed with the schema as prefix.

## Schema casework

### casework.case_file

| Column | Type | Null | Key |
|---|---|---|---|
| case_id | uuid | no | PK |
| case_number | text | no |  |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| client_id | uuid | yes | FK to party.client |
| patient_id | uuid | yes | FK to party.patient |
| service_address_id | uuid | yes | FK to party.address |
| referring_clinic_id | uuid | yes | FK to party.referring_clinic |
| inquiry_source | text | yes |  |
| contact_channel | USER-DEFINED | yes |  |
| state | USER-DEFINED | no |  |
| owner_id | uuid | no | FK to hr.employee |
| next_action | text | yes |  |
| next_action_due | timestamp with time zone | yes |  |
| urgency | text | yes |  |
| service_requested | text | yes |  |
| requested_timeframe | text | yes |  |
| authorizer_name | text | yes |  |
| authorizer_relationship | text | yes |  |
| flag_clinical_ok | boolean | no |  |
| flag_safety_ok | boolean | no |  |
| flag_records_ok | boolean | no |  |
| flag_consent_pathway_ok | boolean | no |  |
| flag_payment_ok | boolean | no |  |
| flag_aftercare_ok | boolean | no |  |
| flag_operations_ok | boolean | no |  |
| ready_for_service_by | uuid | yes | FK to hr.employee |
| ready_for_service_at | timestamp with time zone | yes |  |
| last_family_contact_at | timestamp with time zone | yes |  |
| closed_reason | text | yes |  |
| created_at | timestamp with time zone | no |  |
| updated_at | timestamp with time zone | no |  |

### casework.case_state_history

| Column | Type | Null | Key |
|---|---|---|---|
| history_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| from_state | USER-DEFINED | yes |  |
| to_state | USER-DEFINED | no |  |
| changed_by | uuid | yes | FK to hr.employee |
| changed_at | timestamp with time zone | no |  |
| reason | text | yes |  |

### casework.case_task

| Column | Type | Null | Key |
|---|---|---|---|
| task_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| title | text | no |  |
| owner_id | uuid | no | FK to hr.employee |
| due_at | timestamp with time zone | no |  |
| status | USER-DEFINED | no |  |
| blocks_ready_for_service | boolean | no |  |
| completed_at | timestamp with time zone | yes |  |

### casework.contact_log

| Column | Type | Null | Key |
|---|---|---|---|
| contact_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| channel | USER-DEFINED | no |  |
| direction | text | no |  |
| attempted_at | timestamp with time zone | no |  |
| connected | boolean | no |  |
| summary | text | yes |  |
| employee_id | uuid | yes | FK to hr.employee |

### casework.intake_data_point

| Column | Type | Null | Key |
|---|---|---|---|
| data_point_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| point_code | text | no |  |
| category | text | no |  |
| value_text | text | yes |  |
| status | USER-DEFINED | no |  |
| source | USER-DEFINED | no |  |
| reported_on | date | no |  |
| owner_id | uuid | yes | FK to hr.employee |
| blocks_progress | boolean | no |  |

### casework.records_request

| Column | Type | Null | Key |
|---|---|---|---|
| request_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| clinic_id | uuid | no | FK to party.referring_clinic |
| authorization_obtained_at | timestamp with time zone | yes |  |
| requested_at | timestamp with time zone | yes |  |
| received_at | timestamp with time zone | yes |  |
| followup_owner_id | uuid | yes | FK to hr.employee |
| summary | text | yes |  |

### casework.rfs_checklist

| Column | Type | Null | Key |
|---|---|---|---|
| case_id | uuid | no | PK, FK to casework.case_file |
| item_no | smallint | no | PK |
| satisfied | boolean | no |  |
| verified_by | uuid | yes | FK to hr.employee |
| verified_at | timestamp with time zone | yes |  |
| note | text | yes |  |

### casework.safety_review

| Column | Type | Null | Key |
|---|---|---|---|
| review_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| review_type | text | no |  |
| reported_facts | text | no |  |
| reviewer_id | uuid | yes | FK to hr.employee |
| disposition | text | yes |  |
| conditions | text | yes |  |
| due_at | timestamp with time zone | yes |  |
| decided_at | timestamp with time zone | yes |  |

### casework.v_case_pipeline

| Column | Type | Null | Key |
|---|---|---|---|
| state | USER-DEFINED | yes |  |
| cases | bigint | yes |  |
| oldest_due | timestamp with time zone | yes |  |

### casework.vet_review

| Column | Type | Null | Key |
|---|---|---|---|
| vet_review_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| question | text | no |  |
| urgency | text | yes |  |
| reviewer_id | uuid | yes | FK to hr.employee |
| disposition | text | yes |  |
| decided_at | timestamp with time zone | yes |  |

## Schema comms

### comms.complaint

| Column | Type | Null | Key |
|---|---|---|---|
| complaint_id | uuid | no | PK |
| case_id | uuid | yes | FK to casework.case_file |
| source | text | no |  |
| category | text | no |  |
| description | text | no |  |
| received_at | timestamp with time zone | no |  |
| owner_id | uuid | yes | FK to hr.employee |
| survey_id | uuid | yes | FK to comms.survey |
| resolution | text | yes |  |
| closed_at | timestamp with time zone | yes |  |
| hold_surveys | boolean | no |  |

### comms.message

| Column | Type | Null | Key |
|---|---|---|---|
| message_id | uuid | no | PK |
| case_id | uuid | yes | FK to casework.case_file |
| client_id | uuid | yes | FK to party.client |
| clinic_id | uuid | yes | FK to party.referring_clinic |
| channel | USER-DEFINED | no |  |
| template_code | text | yes |  |
| body_ref | text | yes |  |
| provider_message_id | text | yes |  |
| sent_at | timestamp with time zone | yes |  |
| delivered_at | timestamp with time zone | yes |  |
| status | text | no |  |

### comms.survey

| Column | Type | Null | Key |
|---|---|---|---|
| survey_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| template_id | uuid | no | FK to comms.survey_template |
| token_hash | text | no |  |
| scheduled_for | timestamp with time zone | no |  |
| sent_at | timestamp with time zone | yes |  |
| reminder_sent_at | timestamp with time zone | yes |  |
| completed_at | timestamp with time zone | yes |  |
| suppressed_reason | text | yes |  |
| team_id | uuid | yes | FK to sched.team |
| clinic_id | uuid | yes | FK to party.referring_clinic |

### comms.survey_question

| Column | Type | Null | Key |
|---|---|---|---|
| question_id | uuid | no | PK |
| template_id | uuid | no | FK to comms.survey_template |
| position | smallint | no |  |
| prompt | text | no |  |
| kind | text | no |  |
| topic | text | yes |  |

### comms.survey_response

| Column | Type | Null | Key |
|---|---|---|---|
| survey_id | uuid | no | PK, FK to comms.survey |
| question_id | uuid | no | PK, FK to comms.survey_question |
| score | smallint | yes |  |
| answer_text | text | yes |  |

### comms.survey_template

| Column | Type | Null | Key |
|---|---|---|---|
| template_id | uuid | no | PK |
| name | text | no |  |
| version | integer | no |  |
| send_delay_days | integer | no |  |
| is_active | boolean | no |  |

### comms.v_survey_coverage

| Column | Type | Null | Key |
|---|---|---|---|
| month | timestamp with time zone | yes |  |
| completed_cases | bigint | yes |  |
| surveys_created | bigint | yes |  |
| surveys_sent | bigint | yes |  |
| surveys_completed | bigint | yes |  |

## Schema cs

### cs.container

| Column | Type | Null | Key |
|---|---|---|---|
| container_id | uuid | no | PK |
| drug_product_id | uuid | no | FK to cs.drug_product |
| container_code | text | no |  |
| lot_number | text | no |  |
| expiry_date | date | no |  |
| initial_volume | numeric | no |  |
| current_balance | numeric | no |  |
| status | USER-DEFINED | no |  |
| supplier_id | uuid | yes | FK to party.supplier |
| supplier_invoice_ref | text | yes |  |
| dea_form_222_ref | text | yes |  |
| received_at | timestamp with time zone | no |  |
| received_by | uuid | no | FK to hr.employee |
| registrant_id | uuid | no | FK to hr.employee |
| current_holder_id | uuid | yes | FK to hr.employee |

### cs.destruction

| Column | Type | Null | Key |
|---|---|---|---|
| destruction_id | uuid | no | PK |
| container_id | uuid | no | FK to cs.container |
| quantity | numeric | no |  |
| method | text | no |  |
| destroyed_at | timestamp with time zone | no |  |
| performed_by | uuid | no | FK to hr.employee |
| witness_id | uuid | no | FK to hr.employee |
| dea_form_41_ref | text | yes |  |

### cs.discrepancy

| Column | Type | Null | Key |
|---|---|---|---|
| discrepancy_id | uuid | no | PK |
| reconciliation_id | uuid | yes | FK to cs.reconciliation |
| container_id | uuid | no | FK to cs.container |
| opened_at | timestamp with time zone | no |  |
| facts | text | no |  |
| escalated_to | ARRAY | yes |  |
| resolution | text | yes |  |
| resolved_by | uuid | yes | FK to hr.employee |
| resolved_at | timestamp with time zone | yes |  |

### cs.drug_product

| Column | Type | Null | Key |
|---|---|---|---|
| drug_product_id | uuid | no | PK |
| name | text | no |  |
| active_ingredient | text | no |  |
| schedule | USER-DEFINED | no |  |
| concentration | text | no |  |
| unit | text | no |  |
| ndc | text | yes |  |
| storage_min_c | numeric | yes |  |
| storage_max_c | numeric | yes |  |
| protect_from_light | boolean | no |  |

### cs.field_transfer

| Column | Type | Null | Key |
|---|---|---|---|
| transfer_id | uuid | no | PK |
| container_id | uuid | no | FK to cs.container |
| business_date | date | no |  |
| veterinarian_id | uuid | no | FK to hr.employee |
| prepared_by | uuid | yes | FK to hr.employee |
| starting_balance | numeric | no |  |
| accepted_at | timestamp with time zone | no |  |
| attestation_hash | text | no |  |
| vehicle_id | uuid | yes | FK to sched.vehicle |
| returned_at | timestamp with time zone | yes |  |
| returned_balance | numeric | yes |  |

### cs.inventory_count

| Column | Type | Null | Key |
|---|---|---|---|
| count_id | uuid | no | PK |
| count_type | text | no |  |
| counted_at | timestamp with time zone | no |  |
| counted_by | uuid | no | FK to hr.employee |
| witness_id | uuid | yes | FK to hr.employee |
| open_or_close_of_business | text | yes |  |

### cs.inventory_count_line

| Column | Type | Null | Key |
|---|---|---|---|
| count_id | uuid | no | PK, FK to cs.inventory_count |
| container_id | uuid | no | PK, FK to cs.container |
| counted_quantity | numeric | no |  |
| book_quantity | numeric | no |  |

### cs.loss_report

| Column | Type | Null | Key |
|---|---|---|---|
| loss_report_id | uuid | no | PK |
| container_id | uuid | no | FK to cs.container |
| discovered_at | timestamp with time zone | no |  |
| loss_type | text | no |  |
| quantity_lost | numeric | no |  |
| circumstances | text | no |  |
| police_report_ref | text | yes |  |
| dea_notified_at | timestamp with time zone | yes |  |
| dea_form_106_ref | text | yes |  |
| board_of_pharmacy_notified_at | timestamp with time zone | yes |  |
| filed_by | uuid | yes | FK to hr.employee |

### cs.reconciliation

| Column | Type | Null | Key |
|---|---|---|---|
| reconciliation_id | uuid | no | PK |
| transfer_id | uuid | no | FK to cs.field_transfer |
| expected_balance | numeric | no |  |
| physical_balance | numeric | no |  |
| variance | numeric | yes |  |
| measurement_method | text | no |  |
| reconciled_by | uuid | no | FK to hr.employee |
| reconciled_at | timestamp with time zone | no |  |

### cs.storage_area

| Column | Type | Null | Key |
|---|---|---|---|
| storage_area_id | uuid | no | PK |
| kind | text | no |  |
| vehicle_id | uuid | yes | FK to sched.vehicle |
| name | text | no |  |
| approved_min_c | numeric | yes |  |
| approved_max_c | numeric | yes |  |
| approved_by | uuid | yes | FK to hr.employee |

### cs.temperature_excursion

| Column | Type | Null | Key |
|---|---|---|---|
| excursion_id | uuid | no | PK |
| storage_area_id | uuid | no | FK to cs.storage_area |
| started_at | timestamp with time zone | no |  |
| ended_at | timestamp with time zone | yes |  |
| peak_temp_c | numeric | yes |  |
| cause | text | yes |  |
| affected_container_ids | ARRAY | yes |  |
| disposition | text | yes |  |
| approved_by | uuid | yes | FK to hr.employee |
| approved_at | timestamp with time zone | yes |  |

### cs.temperature_reading

| Column | Type | Null | Key |
|---|---|---|---|
| reading_id | bigint | no | PK |
| storage_area_id | uuid | no | FK to cs.storage_area |
| device_id | uuid | yes | FK to platform.device |
| read_at | timestamp with time zone | no |  |
| temp_c | numeric | no |  |
| humidity_pct | numeric | yes |  |

### cs.use_entry

| Column | Type | Null | Key |
|---|---|---|---|
| use_id | uuid | no | PK |
| transfer_id | uuid | no | FK to cs.field_transfer |
| container_id | uuid | no | FK to cs.container |
| visit_id | uuid | yes | FK to visit.visit |
| patient_id | uuid | yes | FK to party.patient |
| use_type | USER-DEFINED | no |  |
| volume | numeric | no |  |
| route | text | yes |  |
| indication | text | yes |  |
| balance_after | numeric | no |  |
| recorded_at | timestamp with time zone | no |  |
| recorded_by | uuid | no | FK to hr.employee |
| witness_id | uuid | yes | FK to hr.employee |
| device_id | uuid | yes | FK to platform.device |

### cs.v_daily_reconciliation

| Column | Type | Null | Key |
|---|---|---|---|
| business_date | date | yes |  |
| container_code | text | yes |  |
| starting_balance | numeric | yes |  |
| used_or_wasted | numeric | yes |  |
| expected_return | numeric | yes |  |
| returned_balance | numeric | yes |  |
| variance | numeric | yes |  |

### cs.v_temperature_out_of_range

| Column | Type | Null | Key |
|---|---|---|---|
| reading_id | bigint | yes |  |
| storage_area_id | uuid | yes |  |
| name | text | yes |  |
| read_at | timestamp with time zone | yes |  |
| temp_c | numeric | yes |  |
| approved_min_c | numeric | yes |  |
| approved_max_c | numeric | yes |  |

## Schema custody

### custody.aftercare_case

| Column | Type | Null | Key |
|---|---|---|---|
| aftercare_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| state | USER-DEFINED | no |  |
| disposition_plan | text | no |  |
| owner_id | uuid | yes | FK to hr.employee |
| handoff_accepted_by | uuid | yes | FK to hr.employee |
| handoff_accepted_at | timestamp with time zone | yes |  |
| hold | USER-DEFINED | yes |  |
| hold_reason | text | yes |  |
| completed_at | timestamp with time zone | yes |  |
| created_at | timestamp with time zone | no |  |

### custody.aftercare_gate

| Column | Type | Null | Key |
|---|---|---|---|
| aftercare_id | uuid | no | PK, FK to custody.aftercare_case |
| gate_no | smallint | no | PK |
| passed_at | timestamp with time zone | yes |  |
| passed_by | uuid | yes | FK to hr.employee |
| conditional | boolean | no |  |
| evidence_ref | text | yes |  |

### custody.aftercare_state_history

| Column | Type | Null | Key |
|---|---|---|---|
| history_id | uuid | no | PK |
| aftercare_id | uuid | no | FK to custody.aftercare_case |
| from_state | USER-DEFINED | yes |  |
| to_state | USER-DEFINED | no |  |
| changed_by | uuid | yes | FK to hr.employee |
| changed_at | timestamp with time zone | no |  |
| reason | text | yes |  |

### custody.clinic_notification

| Column | Type | Null | Key |
|---|---|---|---|
| notification_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| clinic_id | uuid | no | FK to party.referring_clinic |
| kind | text | no |  |
| sent_at | timestamp with time zone | yes |  |
| channel | USER-DEFINED | yes |  |

### custody.crematory_transfer

| Column | Type | Null | Key |
|---|---|---|---|
| transfer_id | uuid | no | PK |
| crematory_id | uuid | no | FK to party.crematory_partner |
| route_id | uuid | yes | FK to sched.route |
| handed_off_at | timestamp with time zone | no |  |
| handed_off_by | uuid | no | FK to hr.employee |
| receipt_reference | text | yes |  |
| package_condition | text | yes |  |

### custody.crematory_transfer_item

| Column | Type | Null | Key |
|---|---|---|---|
| transfer_id | uuid | no | PK, FK to custody.crematory_transfer |
| tag_id | uuid | no | PK, FK to custody.custody_tag |
| accepted_at | timestamp with time zone | yes |  |
| disposition_completed_at | timestamp with time zone | yes |  |
| crematory_record_ref | text | yes |  |

### custody.custody_event

| Column | Type | Null | Key |
|---|---|---|---|
| event_id | uuid | no | PK |
| tag_id | uuid | no | FK to custody.custody_tag |
| event_type | USER-DEFINED | no |  |
| actor_id | uuid | no | FK to hr.employee |
| verifier_id | uuid | yes | FK to hr.employee |
| occurred_at | timestamp with time zone | no |  |
| from_location_id | uuid | yes | FK to custody.storage_location |
| to_location_id | uuid | yes | FK to custody.storage_location |
| latitude | numeric | yes |  |
| longitude | numeric | yes |  |
| method | text | no |  |
| device_id | uuid | yes | FK to platform.device |
| note | text | yes |  |

### custody.custody_tag

| Column | Type | Null | Key |
|---|---|---|---|
| tag_id | uuid | no | PK |
| tag_code | text | no |  |
| business_date | date | no |  |
| case_id | uuid | yes | FK to casework.case_file |
| patient_id | uuid | yes | FK to party.patient |
| printed_by | uuid | no | FK to hr.employee |
| printed_at | timestamp with time zone | no |  |
| cremation_type | text | yes |  |
| special_instructions | text | yes |  |
| voided_at | timestamp with time zone | yes |  |

### custody.memorial_item

| Column | Type | Null | Key |
|---|---|---|---|
| memorial_item_id | uuid | no | PK |
| aftercare_id | uuid | no | FK to custody.aftercare_case |
| item_type | text | no |  |
| inventory_item_id | uuid | yes | FK to inv.item |
| state | text | no |  |
| engraving_text | text | yes |  |
| price_item_id | uuid | yes | FK to fin.price_item |
| qc_by | uuid | yes | FK to hr.employee |
| qc_at | timestamp with time zone | yes |  |

### custody.release_record

| Column | Type | Null | Key |
|---|---|---|---|
| release_id | uuid | no | PK |
| return_id | uuid | no | FK to custody.return_appointment |
| recipient_name | text | no |  |
| recipient_identity_verified | boolean | no |  |
| signature_image_ref | text | yes |  |
| released_at | timestamp with time zone | no |  |
| released_by | uuid | no | FK to hr.employee |
| tag_match_verified | boolean | no |  |

### custody.return_appointment

| Column | Type | Null | Key |
|---|---|---|---|
| return_id | uuid | no | PK |
| aftercare_id | uuid | no | FK to custody.aftercare_case |
| method | text | no |  |
| window_start | timestamp with time zone | yes |  |
| window_end | timestamp with time zone | yes |  |
| assigned_to | uuid | yes | FK to hr.employee |
| route_stop_id | uuid | yes | FK to sched.route_stop |
| status | text | no |  |

### custody.storage_location

| Column | Type | Null | Key |
|---|---|---|---|
| location_id | uuid | no | PK |
| name | text | no |  |
| kind | text | no |  |
| storage_area_id | uuid | yes | FK to cs.storage_area |
| vehicle_id | uuid | yes | FK to sched.vehicle |

### custody.v_open_custody

| Column | Type | Null | Key |
|---|---|---|---|
| tag_id | uuid | yes |  |
| tag_code | text | yes |  |
| event_type | USER-DEFINED | yes |  |
| occurred_at | timestamp with time zone | yes |  |
| actor_id | uuid | yes |  |

## Schema fin

### fin.accounting_sync

| Column | Type | Null | Key |
|---|---|---|---|
| sync_id | uuid | no | PK |
| entity_type | text | no |  |
| entity_id | uuid | no |  |
| external_id | text | yes |  |
| status | text | no |  |
| attempts | integer | no |  |
| last_error | text | yes |  |
| last_attempt_at | timestamp with time zone | yes |  |

### fin.invoice

| Column | Type | Null | Key |
|---|---|---|---|
| invoice_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| quote_id | uuid | yes | FK to fin.quote |
| invoice_number | text | no |  |
| issued_at | timestamp with time zone | no |  |
| subtotal_cents | bigint | no |  |
| tax_cents | bigint | no |  |
| adjustments_cents | bigint | no |  |
| amount_due_cents | bigint | no |  |
| accounting_sync_id | text | yes |  |

### fin.invoice_line

| Column | Type | Null | Key |
|---|---|---|---|
| invoice_line_id | uuid | no | PK |
| invoice_id | uuid | no | FK to fin.invoice |
| price_item_id | uuid | yes | FK to fin.price_item |
| description | text | no |  |
| quantity | integer | no |  |
| unit_price_cents | bigint | no |  |
| tax_code | text | no |  |
| tax_cents | bigint | no |  |

### fin.payment

| Column | Type | Null | Key |
|---|---|---|---|
| payment_id | uuid | no | PK |
| invoice_id | uuid | no | FK to fin.invoice |
| amount_cents | bigint | no |  |
| status | USER-DEFINED | no |  |
| method_category | USER-DEFINED | yes |  |
| stripe_payment_intent_id | text | yes |  |
| stripe_charge_id | text | yes |  |
| collected_by | uuid | yes | FK to hr.employee |
| collected_on_device | uuid | yes | FK to platform.device |
| paid_at | timestamp with time zone | yes |  |
| idempotency_key | text | no |  |
| created_at | timestamp with time zone | no |  |

### fin.payment_exception

| Column | Type | Null | Key |
|---|---|---|---|
| exception_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| kind | text | no |  |
| amount_cents | bigint | yes |  |
| approved_by | uuid | no | FK to hr.employee |
| approver_authority | text | no |  |
| reason | text | no |  |
| approved_at | timestamp with time zone | no |  |

### fin.price_item

| Column | Type | Null | Key |
|---|---|---|---|
| price_item_id | uuid | no | PK |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| sku | text | no |  |
| description | text | no |  |
| is_mandatory | boolean | no |  |
| unit_price_cents | bigint | no |  |
| tax_code | text | no |  |
| accounting_item_id | text | yes |  |
| effective_from | date | no |  |
| effective_to | date | yes |  |

### fin.quote

| Column | Type | Null | Key |
|---|---|---|---|
| quote_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| version | integer | no |  |
| total_cents | bigint | no |  |
| tax_cents | bigint | no |  |
| variability_notes | text | yes |  |
| mandatory_fees_included | boolean | no |  |
| quoted_by | uuid | no | FK to hr.employee |
| quoted_at | timestamp with time zone | no |  |
| accepted_at | timestamp with time zone | yes |  |
| accepted_by_name | text | yes |  |

### fin.quote_line

| Column | Type | Null | Key |
|---|---|---|---|
| quote_line_id | uuid | no | PK |
| quote_id | uuid | no | FK to fin.quote |
| price_item_id | uuid | no | FK to fin.price_item |
| quantity | integer | no |  |
| unit_price_cents | bigint | no |  |
| tax_code | text | no |  |
| tax_cents | bigint | no |  |
| is_optional | boolean | no |  |
| bundle_group | text | yes |  |

### fin.refund

| Column | Type | Null | Key |
|---|---|---|---|
| refund_id | uuid | no | PK |
| payment_id | uuid | no | FK to fin.payment |
| amount_cents | bigint | no |  |
| reason | text | no |  |
| approved_by | uuid | no | FK to hr.employee |
| stripe_refund_id | text | yes |  |
| refunded_at | timestamp with time zone | yes |  |
| accounting_sync_id | text | yes |  |

### fin.v_payment_position

| Column | Type | Null | Key |
|---|---|---|---|
| invoice_id | uuid | yes |  |
| case_id | uuid | yes |  |
| amount_due_cents | bigint | yes |  |
| received_cents | numeric | yes |  |
| refunded_cents | numeric | yes |  |

## Schema hr

### hr.availability

| Column | Type | Null | Key |
|---|---|---|---|
| availability_id | uuid | no | PK |
| employee_id | uuid | no | FK to hr.employee |
| starts_at | timestamp with time zone | no |  |
| ends_at | timestamp with time zone | no |  |
| kind | text | no |  |

### hr.credential

| Column | Type | Null | Key |
|---|---|---|---|
| credential_id | uuid | no | PK |
| employee_id | uuid | no | FK to hr.employee |
| credential_type | text | no |  |
| jurisdiction_id | uuid | yes | FK to ref.jurisdiction |
| identifier_enc | bytea | yes |  |
| issued_on | date | yes |  |
| expires_on | date | yes |  |
| verified_at | timestamp with time zone | yes |  |

### hr.employee

| Column | Type | Null | Key |
|---|---|---|---|
| employee_id | uuid | no | PK |
| hr_external_id | text | yes |  |
| idp_subject | text | yes |  |
| first_name | text | no |  |
| last_name | text | no |  |
| email | text | no |  |
| mobile_e164 | text | yes |  |
| is_active | boolean | no |  |
| hired_on | date | yes |  |
| terminated_on | date | yes |  |

### hr.employee_role

| Column | Type | Null | Key |
|---|---|---|---|
| employee_id | uuid | no | PK, FK to hr.employee |
| role | USER-DEFINED | no | PK |
| granted_by | uuid | yes | FK to hr.employee |
| granted_at | timestamp with time zone | no | PK |
| revoked_at | timestamp with time zone | yes |  |

## Schema inv

### inv.cycle_count

| Column | Type | Null | Key |
|---|---|---|---|
| cycle_count_id | uuid | no | PK |
| scheduled_for | date | no |  |
| stock_location_id | uuid | yes | FK to inv.stock_location |
| counted_by | uuid | yes | FK to hr.employee |
| approved_by | uuid | yes | FK to hr.employee |
| completed_at | timestamp with time zone | yes |  |

### inv.cycle_count_line

| Column | Type | Null | Key |
|---|---|---|---|
| cycle_count_id | uuid | no | PK, FK to inv.cycle_count |
| item_id | uuid | no | PK, FK to inv.item |
| lot_id | uuid | yes | FK to inv.lot |
| expected_qty | numeric | no |  |
| counted_qty | numeric | no |  |
| variance_qty | numeric | yes |  |

### inv.daily_readiness

| Column | Type | Null | Key |
|---|---|---|---|
| readiness_id | uuid | no | PK |
| service_date | date | no |  |
| vehicle_id | uuid | no | FK to sched.vehicle |
| route_ready | boolean | no |  |
| kits_ready | boolean | no |  |
| vehicle_ready | boolean | no |  |
| paperwork_ready | boolean | no |  |
| exceptions | text | yes |  |
| sanitation_done | boolean | no |  |
| submitted_by | uuid | no | FK to hr.employee |
| submitted_at | timestamp with time zone | no |  |

### inv.item

| Column | Type | Null | Key |
|---|---|---|---|
| item_id | uuid | no | PK |
| sku | text | no |  |
| name | text | no |  |
| category | text | no |  |
| unit | text | no |  |
| unit_cost_cents | bigint | yes |  |
| tracks_lot | boolean | no |  |
| storage_requirement | text | yes |  |
| reorder_point | numeric | yes |  |
| par_level | numeric | yes |  |
| safety_stock | numeric | yes |  |
| default_supplier_id | uuid | yes | FK to party.supplier |
| accounting_item_id | text | yes |  |
| drug_product_id | uuid | yes | FK to cs.drug_product |
| is_active | boolean | no |  |

### inv.kit

| Column | Type | Null | Key |
|---|---|---|---|
| kit_id | uuid | no | PK |
| appointment_id | uuid | no | FK to sched.appointment |
| built_by | uuid | yes | FK to hr.employee |
| built_at | timestamp with time zone | yes |  |
| euthabag_size | text | yes |  |
| special_request_items | text | yes |  |
| stock_location_id | uuid | yes | FK to inv.stock_location |

### inv.kit_line

| Column | Type | Null | Key |
|---|---|---|---|
| kit_id | uuid | no | PK, FK to inv.kit |
| item_id | uuid | no | PK, FK to inv.item |
| quantity | numeric | no |  |

### inv.lot

| Column | Type | Null | Key |
|---|---|---|---|
| lot_id | uuid | no | PK |
| item_id | uuid | no | FK to inv.item |
| lot_number | text | no |  |
| expiry_date | date | yes |  |
| quarantined | boolean | no |  |

### inv.po_line

| Column | Type | Null | Key |
|---|---|---|---|
| po_line_id | uuid | no | PK |
| po_id | uuid | no | FK to inv.purchase_order |
| item_id | uuid | no | FK to inv.item |
| quantity_ordered | numeric | no |  |
| quantity_received | numeric | no |  |
| unit_cost_cents | bigint | no |  |

### inv.purchase_order

| Column | Type | Null | Key |
|---|---|---|---|
| po_id | uuid | no | PK |
| po_number | text | no |  |
| supplier_id | uuid | no | FK to party.supplier |
| status | text | no |  |
| created_by | uuid | no | FK to hr.employee |
| approved_by | uuid | yes | FK to hr.employee |
| ordered_at | timestamp with time zone | yes |  |
| expected_at | date | yes |  |
| accounting_sync_id | text | yes |  |

### inv.receipt

| Column | Type | Null | Key |
|---|---|---|---|
| receipt_id | uuid | no | PK |
| po_line_id | uuid | no | FK to inv.po_line |
| lot_id | uuid | yes | FK to inv.lot |
| quantity | numeric | no |  |
| received_by | uuid | no | FK to hr.employee |
| received_at | timestamp with time zone | no |  |
| cs_container_id | uuid | yes | FK to cs.container |

### inv.stock_balance

| Column | Type | Null | Key |
|---|---|---|---|
| item_id | uuid | no | PK, FK to inv.item |
| stock_location_id | uuid | no | PK, FK to inv.stock_location |
| lot_id | uuid | no | PK, FK to inv.lot |
| quantity | numeric | no |  |

### inv.stock_location

| Column | Type | Null | Key |
|---|---|---|---|
| stock_location_id | uuid | no | PK |
| name | text | no |  |
| kind | text | no |  |
| vehicle_id | uuid | yes | FK to sched.vehicle |

### inv.stock_movement

| Column | Type | Null | Key |
|---|---|---|---|
| movement_id | uuid | no | PK |
| item_id | uuid | no | FK to inv.item |
| lot_id | uuid | yes | FK to inv.lot |
| movement_type | USER-DEFINED | no |  |
| from_location_id | uuid | yes | FK to inv.stock_location |
| to_location_id | uuid | yes | FK to inv.stock_location |
| quantity | numeric | no |  |
| visit_id | uuid | yes | FK to visit.visit |
| reference | text | yes |  |
| moved_by | uuid | no | FK to hr.employee |
| moved_at | timestamp with time zone | no |  |

### inv.v_reorder_candidates

| Column | Type | Null | Key |
|---|---|---|---|
| item_id | uuid | yes |  |
| sku | text | yes |  |
| name | text | yes |  |
| reorder_point | numeric | yes |  |
| safety_stock | numeric | yes |  |
| on_hand | numeric | yes |  |

## Schema party

### party.address

| Column | Type | Null | Key |
|---|---|---|---|
| address_id | uuid | no | PK |
| client_id | uuid | no | FK to party.client |
| purpose | text | no |  |
| line1 | text | no |  |
| line2_apt_suite | text | yes |  |
| city | text | no |  |
| state_code | character | no |  |
| zip5 | character | no |  |
| county | text | yes |  |
| latitude | numeric | yes |  |
| longitude | numeric | yes |  |
| residence_type | text | yes |  |
| access_obstacles | text | yes |  |
| access_code_enc | bytea | yes |  |
| pet_location_notes | text | yes |  |
| safety_notes | text | yes |  |

### party.client

| Column | Type | Null | Key |
|---|---|---|---|
| client_id | uuid | no | PK |
| jurisdiction_id | uuid | yes | FK to ref.jurisdiction |
| first_name | text | yes |  |
| last_name | text | yes |  |
| display_name | text | no |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |
| preferred_channel | USER-DEFINED | yes |  |
| language_code | text | no |  |
| accommodations | text | yes |  |
| sms_consent_at | timestamp with time zone | yes |  |
| email_consent_at | timestamp with time zone | yes |  |
| do_not_survey | boolean | no |  |
| created_at | timestamp with time zone | no |  |
| anonymized_at | timestamp with time zone | yes |  |

### party.clinic_contact

| Column | Type | Null | Key |
|---|---|---|---|
| clinic_contact_id | uuid | no | PK |
| clinic_id | uuid | no | FK to party.referring_clinic |
| name | text | no |  |
| role_title | text | yes |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |

### party.crematory_partner

| Column | Type | Null | Key |
|---|---|---|---|
| crematory_id | uuid | no | PK |
| name | text | no |  |
| license_ref | text | yes |  |
| contact_email | text | yes |  |
| contact_phone | text | yes |  |
| integration_mode | text | no |  |
| is_active | boolean | no |  |

### party.patient

| Column | Type | Null | Key |
|---|---|---|---|
| patient_id | uuid | no | PK |
| client_id | uuid | no | FK to party.client |
| name | text | no |  |
| species | USER-DEFINED | no |  |
| sex | USER-DEFINED | no |  |
| is_neutered | boolean | yes |  |
| breed | text | yes |  |
| birth_date | date | yes |  |
| age_years_est | numeric | yes |  |
| weight_kg | numeric | yes |  |
| weight_source | USER-DEFINED | yes |  |
| weight_reported_at | date | yes |  |
| coat_description | text | yes |  |
| behavior_history | text | yes |  |
| mobility_notes | text | yes |  |
| microchip_no | text | yes |  |
| regular_clinic_id | uuid | yes | FK to party.referring_clinic |
| created_at | timestamp with time zone | no |  |

### party.referring_clinic

| Column | Type | Null | Key |
|---|---|---|---|
| clinic_id | uuid | no | PK |
| name | text | no |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |
| address_text | text | yes |  |
| fax_or_portal | text | yes |  |
| relationship_notes | text | yes |  |
| is_active | boolean | no |  |

### party.supplier

| Column | Type | Null | Key |
|---|---|---|---|
| supplier_id | uuid | no | PK |
| name | text | no |  |
| dea_registered | boolean | no |  |
| contact_email | text | yes |  |
| contact_phone | text | yes |  |
| accounting_vendor_id | text | yes |  |
| lead_time_days | integer | yes |  |

## Schema platform

### platform.audit_log

| Column | Type | Null | Key |
|---|---|---|---|
| audit_id | bigint | no | PK |
| occurred_at | timestamp with time zone | no |  |
| actor_id | uuid | yes |  |
| actor_ip | inet | yes |  |
| action | text | no |  |
| entity_type | text | no |  |
| entity_id | text | yes |  |
| before_data | jsonb | yes |  |
| after_data | jsonb | yes |  |
| prev_hash | bytea | yes |  |
| row_hash | bytea | no |  |

### platform.device

| Column | Type | Null | Key |
|---|---|---|---|
| device_id | uuid | no | PK |
| employee_id | uuid | yes | FK to hr.employee |
| device_class | text | no |  |
| capabilities | ARRAY | no |  |
| os_version | text | yes |  |
| app_version | text | yes |  |
| registered_at | timestamp with time zone | no |  |
| last_seen_at | timestamp with time zone | yes |  |
| wiped_at | timestamp with time zone | yes |  |

### platform.document

| Column | Type | Null | Key |
|---|---|---|---|
| document_id | uuid | no | PK |
| case_id | uuid | yes | FK to casework.case_file |
| kind | text | no |  |
| storage_key | text | no |  |
| sha256 | text | no |  |
| content_type | text | no |  |
| created_by | uuid | yes | FK to hr.employee |
| created_at | timestamp with time zone | no |  |
| retention_until | date | yes |  |

### platform.integration_log

| Column | Type | Null | Key |
|---|---|---|---|
| log_id | bigint | no | PK |
| adapter | text | no |  |
| direction | text | no |  |
| external_ref | text | yes |  |
| status | text | no |  |
| http_status | integer | yes |  |
| error_code | text | yes |  |
| request_hash | text | yes |  |
| occurred_at | timestamp with time zone | no |  |

### platform.outbox_event

| Column | Type | Null | Key |
|---|---|---|---|
| event_id | uuid | no | PK |
| aggregate_type | text | no |  |
| aggregate_id | uuid | no |  |
| event_type | text | no |  |
| payload | jsonb | no |  |
| created_at | timestamp with time zone | no |  |
| published_at | timestamp with time zone | yes |  |
| attempts | integer | no |  |

### platform.privacy_request

| Column | Type | Null | Key |
|---|---|---|---|
| request_id | uuid | no | PK |
| client_id | uuid | yes | FK to party.client |
| request_type | text | no |  |
| received_at | timestamp with time zone | no |  |
| due_at | timestamp with time zone | yes |  |
| responded_at | timestamp with time zone | yes |  |
| outcome | text | yes |  |
| legal_hold_reason | text | yes |  |

### platform.report_snapshot

| Column | Type | Null | Key |
|---|---|---|---|
| snapshot_id | uuid | no | PK |
| report_code | text | no |  |
| period_start | date | no |  |
| period_end | date | no |  |
| generated_at | timestamp with time zone | no |  |
| generated_by | uuid | yes | FK to hr.employee |
| payload | jsonb | no |  |

### platform.stripe_webhook_event

| Column | Type | Null | Key |
|---|---|---|---|
| stripe_event_id | text | no | PK |
| event_type | text | no |  |
| received_at | timestamp with time zone | no |  |
| processed_at | timestamp with time zone | yes |  |

### platform.sync_conflict

| Column | Type | Null | Key |
|---|---|---|---|
| conflict_id | uuid | no | PK |
| entity_type | text | no |  |
| entity_id | uuid | no |  |
| device_id | uuid | yes | FK to platform.device |
| client_payload | jsonb | no |  |
| server_payload | jsonb | no |  |
| resolved_by | uuid | yes | FK to hr.employee |
| resolved_at | timestamp with time zone | yes |  |

## Schema ref

### ref.jurisdiction

| Column | Type | Null | Key |
|---|---|---|---|
| jurisdiction_id | uuid | no | PK |
| parent_id | uuid | yes | FK to ref.jurisdiction |
| level | USER-DEFINED | no |  |
| code | text | no |  |
| name | text | no |  |
| is_active | boolean | no |  |

### ref.policy

| Column | Type | Null | Key |
|---|---|---|---|
| policy_id | uuid | no | PK |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| policy_type | text | no |  |
| policy_key | text | no |  |
| value | jsonb | no |  |
| effective_from | date | no |  |
| effective_to | date | yes |  |
| approved_by | uuid | yes | FK to hr.employee |
| approved_at | timestamp with time zone | yes |  |
| source_citation | text | yes |  |

### ref.service_area_zip

| Column | Type | Null | Key |
|---|---|---|---|
| service_region_id | uuid | no | PK, FK to ref.service_region |
| zip5 | character | no | PK |
| county | text | yes |  |

### ref.service_region

| Column | Type | Null | Key |
|---|---|---|---|
| service_region_id | uuid | no | PK |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| name | text | no |  |
| launch_date | date | yes |  |
| is_active | boolean | no |  |

### ref.tax_code

| Column | Type | Null | Key |
|---|---|---|---|
| tax_code_id | uuid | no | PK |
| code | text | no |  |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| rate_bps | integer | no |  |
| is_taxable | boolean | no |  |
| effective_from | date | no |  |
| effective_to | date | yes |  |
| description | text | yes |  |

## Schema sched

### sched.appointment

| Column | Type | Null | Key |
|---|---|---|---|
| appointment_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| team_id | uuid | yes | FK to sched.team |
| window_start | timestamp with time zone | no |  |
| window_end | timestamp with time zone | no |  |
| status | USER-DEFINED | no |  |
| hold_expires_at | timestamp with time zone | yes |  |
| conditions | text | yes |  |
| created_at | timestamp with time zone | no |  |

### sched.route

| Column | Type | Null | Key |
|---|---|---|---|
| route_id | uuid | no | PK |
| team_id | uuid | no | FK to sched.team |
| route_date | date | no |  |
| kind | text | no |  |
| draft_by | uuid | yes | FK to hr.employee |
| approved_by | uuid | yes | FK to hr.employee |
| approved_at | timestamp with time zone | yes |  |
| optimizer_version | text | yes |  |

### sched.route_stop

| Column | Type | Null | Key |
|---|---|---|---|
| route_stop_id | uuid | no | PK |
| route_id | uuid | no | FK to sched.route |
| stop_order | smallint | no |  |
| appointment_id | uuid | yes | FK to sched.appointment |
| destination_text | text | yes |  |
| planned_arrival | timestamp with time zone | yes |  |
| actual_arrival | timestamp with time zone | yes |  |
| actual_departure | timestamp with time zone | yes |  |
| override_reason | text | yes |  |

### sched.team

| Column | Type | Null | Key |
|---|---|---|---|
| team_id | uuid | no | PK |
| service_date | date | no |  |
| guide_id | uuid | no | FK to hr.employee |
| veterinarian_id | uuid | no | FK to hr.employee |
| vehicle_id | uuid | yes | FK to sched.vehicle |

### sched.vehicle

| Column | Type | Null | Key |
|---|---|---|---|
| vehicle_id | uuid | no | PK |
| unit_code | text | no |  |
| plate_enc | bytea | yes |  |
| has_locked_cs_storage | boolean | no |  |
| has_temp_logger | boolean | no |  |
| is_active | boolean | no |  |

## Schema visit

### visit.consent_record

| Column | Type | Null | Key |
|---|---|---|---|
| consent_id | uuid | no | PK |
| visit_id | uuid | no | FK to visit.visit |
| consent_type | text | no |  |
| template_version | text | no |  |
| signer_name | text | no |  |
| signer_relationship | text | yes |  |
| signer_authority_confirmed | boolean | no |  |
| signature_image_ref | text | no |  |
| signed_at | timestamp with time zone | no |  |
| device_id | uuid | yes | FK to platform.device |
| witnessed_by | uuid | yes | FK to hr.employee |

### visit.escalation

| Column | Type | Null | Key |
|---|---|---|---|
| escalation_id | uuid | no | PK |
| visit_id | uuid | no | FK to visit.visit |
| category | text | no |  |
| raised_by | uuid | no | FK to hr.employee |
| medical_director_id | uuid | yes | FK to hr.employee |
| raised_at | timestamp with time zone | no |  |
| guidance | text | yes |  |
| resolved_at | timestamp with time zone | yes |  |

### visit.guide_note

| Column | Type | Null | Key |
|---|---|---|---|
| guide_note_id | uuid | no | PK |
| visit_id | uuid | no | FK to visit.visit |
| author_id | uuid | no | FK to hr.employee |
| memorial_activities | text | yes |  |
| family_notes | text | yes |  |
| pauses_completed | smallint | yes |  |
| created_at | timestamp with time zone | no |  |

### visit.incident_report

| Column | Type | Null | Key |
|---|---|---|---|
| incident_id | uuid | no | PK |
| visit_id | uuid | yes | FK to visit.visit |
| case_id | uuid | yes | FK to casework.case_file |
| category | text | no |  |
| description | text | no |  |
| reported_by | uuid | no | FK to hr.employee |
| occurred_at | timestamp with time zone | no |  |
| escalated_to | text | yes |  |
| closed_at | timestamp with time zone | yes |  |

### visit.medical_record

| Column | Type | Null | Key |
|---|---|---|---|
| medical_record_id | uuid | no | PK |
| visit_id | uuid | no | FK to visit.visit |
| patient_id | uuid | no | FK to party.patient |
| veterinarian_id | uuid | no | FK to hr.employee |
| history_brief | text | yes |  |
| exam_findings | text | yes |  |
| tentative_diagnosis | text | yes |  |
| treatment_plan | text | yes |  |
| indication_for_euthanasia | text | yes |  |
| sedation_summary | text | yes |  |
| euthanasia_route | text | yes |  |
| complications | text | yes |  |
| time_of_death | timestamp with time zone | yes |  |
| death_confirmation_method | text | yes |  |
| signed_at | timestamp with time zone | yes |  |
| retention_until | date | yes |  |

### visit.medical_record_addendum

| Column | Type | Null | Key |
|---|---|---|---|
| addendum_id | uuid | no | PK |
| medical_record_id | uuid | no | FK to visit.medical_record |
| author_id | uuid | no | FK to hr.employee |
| body | text | no |  |
| created_at | timestamp with time zone | no |  |

### visit.medication_administration

| Column | Type | Null | Key |
|---|---|---|---|
| administration_id | uuid | no | PK |
| medical_record_id | uuid | no | FK to visit.medical_record |
| drug_name | text | no |  |
| dose_amount | numeric | no |  |
| dose_unit | text | no |  |
| route | text | no |  |
| administered_at | timestamp with time zone | no |  |
| administered_by | uuid | no | FK to hr.employee |
| cs_use_id | uuid | yes | FK to cs.use_entry |

### visit.records_release

| Column | Type | Null | Key |
|---|---|---|---|
| release_id | uuid | no | PK |
| medical_record_id | uuid | no | FK to visit.medical_record |
| requested_by_name | text | no |  |
| requested_at | timestamp with time zone | no |  |
| due_at | timestamp with time zone | yes |  |
| released_at | timestamp with time zone | yes |  |

### visit.visit

| Column | Type | Null | Key |
|---|---|---|---|
| visit_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| appointment_id | uuid | no | FK to sched.appointment |
| team_id | uuid | no | FK to sched.team |
| status | USER-DEFINED | no |  |
| arrived_at | timestamp with time zone | yes |  |
| arrival_lat | numeric | yes |  |
| arrival_lon | numeric | yes |  |
| departed_at | timestamp with time zone | yes |  |
| family_participants | text | yes |  |
| special_items_with_pet | text | yes |  |
| captured_offline | boolean | no |  |
| synced_at | timestamp with time zone | yes |  |
