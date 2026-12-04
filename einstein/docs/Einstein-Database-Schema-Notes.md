# Einstein Database Schema: Supplementary Notes

Companion to `Einstein-Database-Schema.svg`. Generated from the validated PostgreSQL schema (`einstein/db/01_schema.sql`, introspected into `db/schema.json`). Data is synthetic.

## Totals

- 101 tables, 865 columns, 214 foreign keys, 12 schemas, 7 reporting views.
- Views (not drawn in the diagram): `casework.v_case_pipeline`, `comms.v_survey_coverage`, `cs.v_daily_reconciliation`, `cs.v_temperature_out_of_range`, `custody.v_open_custody`, `fin.v_payment_position`, `inv.v_reorder_candidates`.

## How to read the diagram

- Each schema is a coloured panel; each table lists every column with its type. `PK` marks primary-key columns, `FK` foreign keys, and `*` after a name means NOT NULL.
- Curves connect foreign keys inside a schema. Foreign keys that cross schemas are labelled on the column (`→ schema.table`) and counted in the matrix at the top of the diagram.
- Reading the matrix: the row schema holds the foreign key, the column schema is the one it points to. `custody`, `cs`, `visit` and `casework` lean most on `hr` (who did it) and `party` (who it concerns).

## Schema summary

| Schema | Purpose | Tables | Columns | Outgoing cross-schema FKs |
|---|---|---|---|---|
| `ref` | Reference and jurisdictions | 5 | 32 | 1 |
| `hr` | Human resources | 4 | 28 | 1 |
| `party` | Parties | 7 | 77 | 1 |
| `casework` | Case file and intake | 9 | 94 | 16 |
| `sched` | Scheduling and routing | 5 | 37 | 5 |
| `visit` | Visit and medical record | 9 | 84 | 15 |
| `cs` | Controlled substances and temperature | 13 | 119 | 23 |
| `custody` | Chain of custody and aftercare | 12 | 95 | 24 |
| `fin` | Pricing, payments, refunds | 9 | 84 | 9 |
| `inv` | Inventory and procurement | 13 | 94 | 16 |
| `comms` | Communications and surveys | 6 | 48 | 8 |
| `platform` | Platform, audit, integration | 9 | 73 | 6 |

## `ref` — Reference and jurisdictions

| Table | Columns | Primary key | References |
|---|---|---|---|
| `jurisdiction` | 6 | jurisdiction_id | itself |
| `policy` | 10 | policy_id | hr.employee, jurisdiction |
| `service_area_zip` | 3 | service_region_id, zip5 | service_region |
| `service_region` | 5 | service_region_id | jurisdiction |
| `tax_code` | 8 | tax_code_id | jurisdiction |

## `hr` — Human resources

| Table | Columns | Primary key | References |
|---|---|---|---|
| `availability` | 5 | availability_id | employee |
| `credential` | 8 | credential_id | employee, ref.jurisdiction |
| `employee` | 10 | employee_id | — |
| `employee_role` | 5 | employee_id, role, granted_at | employee |

## `party` — Parties

| Table | Columns | Primary key | References |
|---|---|---|---|
| `address` | 16 | address_id | client |
| `client` | 15 | client_id | ref.jurisdiction |
| `clinic_contact` | 6 | clinic_contact_id | referring_clinic |
| `crematory_partner` | 7 | crematory_id | — |
| `patient` | 18 | patient_id | client, referring_clinic |
| `referring_clinic` | 8 | clinic_id | — |
| `supplier` | 7 | supplier_id | — |

## `casework` — Case file and intake

| Table | Columns | Primary key | References |
|---|---|---|---|
| `case_file` | 31 | case_id | hr.employee, party.address, party.client, party.patient, party.referring_clinic, ref.jurisdiction |
| `case_state_history` | 7 | history_id | case_file, hr.employee |
| `case_task` | 8 | task_id | case_file, hr.employee |
| `contact_log` | 8 | contact_id | case_file, hr.employee |
| `intake_data_point` | 10 | data_point_id | case_file, hr.employee |
| `records_request` | 8 | request_id | case_file, hr.employee, party.referring_clinic |
| `rfs_checklist` | 6 | case_id, item_no | case_file, hr.employee |
| `safety_review` | 9 | review_id | case_file, hr.employee |
| `vet_review` | 7 | vet_review_id | case_file, hr.employee |

## `sched` — Scheduling and routing

| Table | Columns | Primary key | References |
|---|---|---|---|
| `appointment` | 9 | appointment_id | casework.case_file, team |
| `route` | 8 | route_id | hr.employee, team |
| `route_stop` | 9 | route_stop_id | appointment, route |
| `team` | 5 | team_id | hr.employee, vehicle |
| `vehicle` | 6 | vehicle_id | — |

## `visit` — Visit and medical record

| Table | Columns | Primary key | References |
|---|---|---|---|
| `consent_record` | 11 | consent_id | hr.employee, platform.device, visit |
| `escalation` | 8 | escalation_id | hr.employee, visit |
| `guide_note` | 7 | guide_note_id | hr.employee, visit |
| `incident_report` | 9 | incident_id | casework.case_file, hr.employee, visit |
| `medical_record` | 16 | medical_record_id | hr.employee, party.patient, visit |
| `medical_record_addendum` | 5 | addendum_id | hr.employee, medical_record |
| `medication_administration` | 9 | administration_id | cs.use_entry, hr.employee, medical_record |
| `records_release` | 6 | release_id | medical_record |
| `visit` | 13 | visit_id | casework.case_file, sched.appointment, sched.team |

## `cs` — Controlled substances and temperature

| Table | Columns | Primary key | References |
|---|---|---|---|
| `container` | 15 | container_id | drug_product, hr.employee, party.supplier |
| `destruction` | 8 | destruction_id | container, hr.employee |
| `discrepancy` | 9 | discrepancy_id | container, hr.employee, reconciliation |
| `drug_product` | 10 | drug_product_id | — |
| `field_transfer` | 11 | transfer_id | container, hr.employee, sched.vehicle |
| `inventory_count` | 6 | count_id | hr.employee |
| `inventory_count_line` | 4 | count_id, container_id | container, inventory_count |
| `loss_report` | 11 | loss_report_id | container, hr.employee |
| `reconciliation` | 8 | reconciliation_id | field_transfer, hr.employee |
| `storage_area` | 7 | storage_area_id | hr.employee, sched.vehicle |
| `temperature_excursion` | 10 | excursion_id | hr.employee, storage_area |
| `temperature_reading` | 6 | reading_id | platform.device, storage_area |
| `use_entry` | 14 | use_id | container, field_transfer, hr.employee, party.patient, platform.device, visit.visit |

## `custody` — Chain of custody and aftercare

| Table | Columns | Primary key | References |
|---|---|---|---|
| `aftercare_case` | 11 | aftercare_id | casework.case_file, hr.employee |
| `aftercare_gate` | 6 | aftercare_id, gate_no | aftercare_case, hr.employee |
| `aftercare_state_history` | 7 | history_id | aftercare_case, hr.employee |
| `clinic_notification` | 6 | notification_id | casework.case_file, party.referring_clinic |
| `crematory_transfer` | 7 | transfer_id | hr.employee, party.crematory_partner, sched.route |
| `crematory_transfer_item` | 5 | transfer_id, tag_id | crematory_transfer, custody_tag |
| `custody_event` | 13 | event_id | custody_tag, hr.employee, platform.device, storage_location |
| `custody_tag` | 10 | tag_id | casework.case_file, hr.employee, party.patient |
| `memorial_item` | 9 | memorial_item_id | aftercare_case, fin.price_item, hr.employee, inv.item |
| `release_record` | 8 | release_id | hr.employee, return_appointment |
| `return_appointment` | 8 | return_id | aftercare_case, hr.employee, sched.route_stop |
| `storage_location` | 5 | location_id | cs.storage_area, sched.vehicle |

## `fin` — Pricing, payments, refunds

| Table | Columns | Primary key | References |
|---|---|---|---|
| `accounting_sync` | 8 | sync_id | — |
| `invoice` | 10 | invoice_id | casework.case_file, quote |
| `invoice_line` | 8 | invoice_line_id | invoice, price_item |
| `payment` | 12 | payment_id | hr.employee, invoice, platform.device |
| `payment_exception` | 8 | exception_id | casework.case_file, hr.employee |
| `price_item` | 10 | price_item_id | ref.jurisdiction |
| `quote` | 11 | quote_id | casework.case_file, hr.employee |
| `quote_line` | 9 | quote_line_id | price_item, quote |
| `refund` | 8 | refund_id | hr.employee, payment |

## `inv` — Inventory and procurement

| Table | Columns | Primary key | References |
|---|---|---|---|
| `cycle_count` | 6 | cycle_count_id | hr.employee, stock_location |
| `cycle_count_line` | 6 | cycle_count_id, item_id | cycle_count, item, lot |
| `daily_readiness` | 11 | readiness_id | hr.employee, sched.vehicle |
| `item` | 15 | item_id | cs.drug_product, party.supplier |
| `kit` | 7 | kit_id | hr.employee, sched.appointment, stock_location |
| `kit_line` | 3 | kit_id, item_id | item, kit |
| `lot` | 5 | lot_id | item |
| `po_line` | 6 | po_line_id | item, purchase_order |
| `purchase_order` | 9 | po_id | hr.employee, party.supplier |
| `receipt` | 7 | receipt_id | cs.container, hr.employee, lot, po_line |
| `stock_balance` | 4 | item_id, stock_location_id, lot_id | item, lot, stock_location |
| `stock_location` | 4 | stock_location_id | sched.vehicle |
| `stock_movement` | 11 | movement_id | hr.employee, item, lot, stock_location, visit.visit |

## `comms` — Communications and surveys

| Table | Columns | Primary key | References |
|---|---|---|---|
| `complaint` | 11 | complaint_id | casework.case_file, hr.employee, survey |
| `message` | 11 | message_id | casework.case_file, party.client, party.referring_clinic |
| `survey` | 11 | survey_id | casework.case_file, party.referring_clinic, sched.team, survey_template |
| `survey_question` | 6 | question_id | survey_template |
| `survey_response` | 4 | survey_id, question_id | survey, survey_question |
| `survey_template` | 5 | template_id | — |

## `platform` — Platform, audit, integration

| Table | Columns | Primary key | References |
|---|---|---|---|
| `audit_log` | 11 | audit_id | — |
| `device` | 9 | device_id | hr.employee |
| `document` | 9 | document_id | casework.case_file, hr.employee |
| `integration_log` | 9 | log_id | — |
| `outbox_event` | 8 | event_id | — |
| `privacy_request` | 8 | request_id | party.client |
| `report_snapshot` | 7 | snapshot_id | hr.employee |
| `stripe_webhook_event` | 4 | stripe_event_id | — |
| `sync_conflict` | 8 | conflict_id | device, hr.employee |

## Conventions

- Identifiers are UUIDs; money is stored as integer cents; timestamps are `timestamptz` in UTC.
- State-history and audit tables are append-only; signed records change only through addenda.
- Column-level descriptions are in `docs/Data-Dictionary.md`; DDL is in `db/01_schema.sql` with integrity rules in `db/02_integrity.sql`.
