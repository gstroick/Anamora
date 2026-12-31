# Einstein Data Dictionary

Generated from the validated schema (`db/schema.json`). Columns: name, type, null, key. Includes the 121 tables and 7 reporting views, listed with the schema as prefix.



## Table index

| Table | Purpose | Columns |
|---|---|---|
| `casework.case_file` | Intake case file for one family and pet; holds state, owner, next action and the seven Ready for Service flags. | 33 |
| `casework.case_state_history` | Append-only log of every case state change with actor, time and reason. | 7 |
| `casework.case_task` | Task on a case, with owner and due time; a task can block Ready for Service. | 8 |
| `casework.contact_log` | Each call, text or email attempt to or from the family, and whether it connected. | 8 |
| `casework.intake_data_point` | Individual intake facts (code, category, value, source) with a status and a blocks-progress flag. | 10 |
| `casework.records_request` | Request for the pet's records from a referring clinic, from authorization to receipt. | 8 |
| `casework.rfs_checklist` | Ready for Service checklist item per case: satisfied, who verified and when. | 6 |
| `casework.safety_review` | Safety review of reported facts (for example a bite or access risk) with disposition and conditions. | 9 |
| `casework.vet_review` | Clinical question put to a veterinarian during intake, with urgency and decision. | 7 |
| `comms.complaint` | Complaint or concern from any source, with owner, resolution and a hold on surveys. | 11 |
| `comms.message` | Outbound or inbound message record (channel, template, provider id, delivery status); body is stored by reference. | 11 |
| `comms.survey` | One survey instance sent for a case, with hashed access token, schedule and completion times. | 11 |
| `comms.survey_question` | Question within a survey template, with position, kind and topic. | 6 |
| `comms.survey_response` | Answer (score or text) to one question of one survey. | 4 |
| `comms.survey_template` | Versioned survey template with send delay and active flag. | 5 |
| `cs.container` | Controlled-substance container (vial or bottle) with lot, expiry, balance, holder and DEA receiving references. | 15 |
| `cs.destruction` | Destruction of controlled-substance quantity, with method, witness and DEA Form 41 reference. | 8 |
| `cs.discrepancy` | Open discrepancy found at reconciliation, with facts, escalation and resolution. | 9 |
| `cs.drug_product` | Drug catalogue entry: schedule, concentration, NDC and storage temperature range. | 10 |
| `cs.field_transfer` | Daily transfer of a container to a veterinarian's vehicle, with starting balance, signed acceptance and return balance. | 11 |
| `cs.inventory_count` | Header of an open- or close-of-business controlled-substance count, with counter and witness. | 6 |
| `cs.inventory_count_line` | Counted versus book quantity for one container in a count. | 4 |
| `cs.loss_report` | Loss or theft report with circumstances and DEA, police and Board of Pharmacy notifications. | 11 |
| `cs.reconciliation` | End-of-day reconciliation of expected versus physical balance with the variance. | 8 |
| `cs.storage_area` | Approved controlled-substance or temperature-controlled storage area, with approved temperature range. | 7 |
| `cs.temperature_excursion` | Period a storage area was outside its approved range, with peak, cause and disposition of affected containers. | 10 |
| `cs.temperature_reading` | Time-stamped temperature and humidity reading from a logger device. | 6 |
| `cs.use_entry` | Append-only ledger line for each draw, administration and waste, with running balance, witness and consent link. | 14 |
| `custody.aftercare_case` | Aftercare case for one pet: current state (18 states), disposition plan, hold and hand-off acceptance. | 11 |
| `custody.aftercare_gate` | Aftercare gate passed (number, who, when, evidence), including conditional passes. | 6 |
| `custody.aftercare_state_history` | Append-only log of aftercare state changes with actor and reason. | 7 |
| `custody.clinic_notification` | Notification sent to the referring clinic about the case outcome. | 6 |
| `custody.crematory_transfer` | Hand-off of remains to a crematory on a route, with receipt reference and package condition. | 7 |
| `custody.crematory_transfer_item` | One custody tag within a crematory transfer, with acceptance and completion references. | 5 |
| `custody.custody_event` | Append-only chain-of-custody event for a tag: who, verified by, where, when, how. | 13 |
| `custody.custody_tag` | Custody tag (code, business date, case, patient, cremation type) issued to travel with the remains. | 10 |
| `custody.memorial_item` | Memorial item for an aftercare case (type, engraving, quality check), linked to inventory and price. | 9 |
| `custody.release_record` | Return of remains to the family: recipient, identity check, signature and tag match. | 8 |
| `custody.return_appointment` | Scheduled return of remains (delivery or pick-up) with window, assignee and status. | 8 |
| `custody.storage_location` | Place where remains are held (storage area or vehicle) for custody movements. | 5 |
| `fin.accounting_sync` | Status and retry log for syncing an entity to the accounting system. | 8 |
| `fin.invoice` | Invoice for a case with subtotal, tax, adjustments and amount due in cents. | 10 |
| `fin.invoice_line` | Invoice line with quantity, unit price, tax code and tax. | 8 |
| `fin.payment` | Payment against an invoice, with Stripe references, collector device and idempotency key. | 12 |
| `fin.payment_exception` | Approved exception to payment rules (kind, amount, approver authority, reason). | 8 |
| `fin.price_item` | Price list entry per jurisdiction with SKU, tax code and effective dates. | 10 |
| `fin.quote` | Versioned quote for a case with total, tax, mandatory-fee disclosure and acceptance. | 11 |
| `fin.quote_line` | Quote line, optional or bundled, with price and tax. | 9 |
| `fin.refund` | Refund against a payment, with approver and Stripe reference. | 8 |
| `hr.availability` | Employee availability or time-off window. | 5 |
| `hr.credential` | Employee license or registration (type, jurisdiction, encrypted identifier, expiry, verification). | 8 |
| `hr.dea_registration` | DEA license control number for a veterinarian. | 2 |
| `hr.employee` | Employee record linked to the identity provider; contact details and employment dates. | 17 |
| `hr.employee_phone` | Staff phone numbers. | 5 |
| `hr.employee_role` | Role granted to an employee with grant and revoke times (drives access control). | 5 |
| `hr.office` | Anamora office address and phone number. | 9 |
| `hr.office_service_area` | County, city or neighborhood an office supports. | 5 |
| `hr.vet_licensure` | Veterinary credential and the state it is licensed in. | 4 |
| `inv.cycle_count` | Scheduled inventory cycle count with counter and approver. | 6 |
| `inv.cycle_count_line` | Expected, counted and variance quantity per item and lot in a cycle count. | 6 |
| `inv.daily_readiness` | Evening readiness check for tomorrow's vehicle: route, kits, vehicle, paperwork, sanitation and exceptions. | 11 |
| `inv.item` | Inventory item with SKU, unit cost, lot tracking, reorder point, par level and default supplier. | 15 |
| `inv.kit` | Visit kit built for an appointment, with bag size and special-request items. | 7 |
| `inv.kit_line` | Item and quantity within a kit. | 3 |
| `inv.lot` | Lot of an item with lot number, expiry and quarantine flag. | 5 |
| `inv.po_line` | Purchase-order line with ordered and received quantity and unit cost. | 6 |
| `inv.purchase_order` | Purchase order to a supplier with status, approver and expected date. | 9 |
| `inv.receipt` | Receipt of goods against a PO line into a lot, linked to a controlled-substance container when applicable. | 7 |
| `inv.stock_balance` | Current quantity per item, location and lot. | 4 |
| `inv.stock_location` | Stock location (shelf, room or vehicle). | 4 |
| `inv.stock_movement` | Ledger of stock movements between locations or to a visit, with type, quantity and mover. | 11 |
| `party.address` | Service or billing address with access notes, pet location, safety notes and encrypted access code. | 16 |
| `party.authorized_representative` | Person other than the client (co-owner or representative) authorized to act for the pet, with email, role and SMS willingness. | 9 |
| `party.authorized_representative_phone` | Phone number of an authorized representative with its identifier (Home, Mobile, Work, Other) and a primary flag. | 5 |
| `party.client` | Client (pet owner) contact record with channel preferences and consent times; supports anonymization. | 14 |
| `party.client_comm_pref` | Client choice, per channel (email or SMS) and message type, of what Anamora may send. | 5 |
| `party.client_phone` | Client phone number with its identifier (Home, Mobile, Work, Other) and a primary flag; one primary per client. | 5 |
| `party.clinic_contact` | Named contact at a referring clinic. | 6 |
| `party.crematory_partner` | Crematory partner with license reference and integration mode. | 7 |
| `party.patient` | Pet (patient) record: species, breed, weight, mobility and behavior notes, microchip and regular clinic. | 19 |
| `party.patient_breed` | Breed of a pet: a primary breed and an optional second breed; Unknown is the default. | 3 |
| `party.referring_clinic` | Referring veterinary clinic with contact and relationship notes. | 14 |
| `party.supplier` | Supplier, including whether it is DEA registered, with accounting vendor id. | 7 |
| `party.veterinarian` | Referral veterinarian directory entry (name, clinic, contact), selectable at intake or added by the care coordinator. | 10 |
| `platform.audit_log` | Append-only, hash-chained audit trail of actions with before and after data. | 11 |
| `platform.device` | Registered phone or tablet or printer with capabilities, versions and remote-wipe time. | 9 |
| `platform.document` | Stored document reference (storage key, SHA-256, type) with retention date. | 9 |
| `platform.integration_log` | Log of calls to external systems with status and error code; no PHI. | 9 |
| `platform.outbox_event` | Transactional outbox event waiting to be published to integrations. | 8 |
| `platform.privacy_request` | Client privacy request (access, deletion) with due date, outcome and legal hold. | 8 |
| `platform.report_snapshot` | Frozen report output for a period, for reproducible management and compliance reports. | 7 |
| `platform.stripe_webhook_event` | Stripe webhook event id, used to process each event once. | 4 |
| `platform.sync_conflict` | Offline sync conflict with both versions kept until a person resolves it. | 8 |
| `ref.appointment_type` | List of schedulable services (Euthanasia, Aftercare Delivery). | 4 |
| `ref.breed` | Breed list per species, including Unknown; loaded from provided tables. | 9 |
| `ref.jurisdiction` | Tree of jurisdictions (country, state, metro, county) via parent id. | 6 |
| `ref.policy` | Dated, approved policy rule per jurisdiction (value as JSON with citation). | 10 |
| `ref.service_area_zip` | ZIP codes within a service region, with county. | 3 |
| `ref.service_region` | Service region with launch date and active flag. | 5 |
| `ref.sex` | List of pet sex values (Female, Male). | 4 |
| `ref.species` | List of species (Canine, Feline). | 4 |
| `ref.tax_code` | Tax code and rate in basis points per jurisdiction with effective dates. | 8 |
| `sched.appointment` | Appointment window with status, hold expiry and conditions. | 16 |
| `sched.route` | Daily route for a team with draft and approval and optimizer version. | 8 |
| `sched.route_stop` | Ordered stop on a route with planned and actual times and override reason. | 9 |
| `sched.service_team` | Anamora service team (for example Aster, Birch, Cedar) with its display color for the schedule. | 7 |
| `sched.service_team_area` | Service area covered by a field team. | 2 |
| `sched.shift` | Working hours, regular or on-call, drawn by Operations for a role (field team, care coordinator, operations or aftercare) at an office. | 7 |
| `sched.shift_assignment` | A field team or staff member placed on a shift for one date. | 5 |
| `sched.shift_date` | A date on which a shift applies. | 2 |
| `sched.team` | Daily team: Guide, veterinarian and vehicle for a service date. | 6 |
| `sched.vehicle` | Service vehicle with encrypted plate, locked controlled-substance storage and temperature logger flags. | 6 |
| `visit.consent_record` | Signed consent with template version, signer, authority check, signature image and witness. | 11 |
| `visit.escalation` | Escalation raised during a visit to the Medical Director, with guidance and resolution. | 8 |
| `visit.guide_note` | Guide's note on memorial activities, family notes and pauses completed. | 7 |
| `visit.incident_report` | Incident report for a visit or case, with escalation and closure. | 9 |
| `visit.medical_record` | Clinical record for the visit; locks when signed (changes then use addenda). | 16 |
| `visit.medical_record_addendum` | Append-only addendum to a signed medical record. | 5 |
| `visit.medication_administration` | Medication given during the visit, linked to the controlled-substance use entry. | 9 |
| `visit.records_release` | Request to release the medical record, with due date and release time. | 6 |
| `visit.visit` | In-home visit with arrival and departure, participants, offline capture and sync time. | 13 |

Each table below carries an entry (purpose, keys, relationships, integrity rules) followed by its column list. The diagrams `diagrams/Einstein-Database-Schema.svg` and `diagrams/Einstein-Object-Architecture.svg` show the same design visually.

## Schema casework


### casework.case_file

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Intake case file for one family and pet; holds state, owner, next action and the seven Ready for Service flags.

- **Primary key:** `case_id`  ·  **Columns:** 33
- **References:** `hr.employee`, `party.address`, `party.client`, `party.patient`, `party.referring_clinic`, `party.veterinarian`, `ref.jurisdiction`, `sched.service_team`
- **Referenced by:** `casework.case_state_history`, `casework.case_task`, `casework.contact_log`, `casework.intake_data_point`, `casework.records_request`, `casework.rfs_checklist`, `casework.safety_review`, `casework.vet_review`, `comms.complaint`, `comms.message`, `comms.survey`, `custody.aftercare_case`, `custody.clinic_notification`, `custody.custody_tag`, `fin.invoice`, `fin.payment_exception`, `fin.quote`, `platform.document`, `sched.appointment`, `visit.incident_report`, `visit.visit`
- **Integrity:** State changes are written to `casework.case_state_history` by trigger `trg_case_state`.
<!-- TABLE-ENTRY:END -->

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
| urgency_start | timestamp with time zone | yes |  |
| urgency_end | timestamp with time zone | yes |  |
| service_requested | text | yes |  |
| referring_veterinarian_id | uuid | yes | FK to party.veterinarian |
| preferred_service_team_id | uuid | yes | FK to sched.service_team |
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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only log of every case state change with actor, time and reason.

- **Primary key:** `history_id`  ·  **Columns:** 7
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Task on a case, with owner and due time; a task can block Ready for Service.

- **Primary key:** `task_id`  ·  **Columns:** 8
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Each call, text or email attempt to or from the family, and whether it connected.

- **Primary key:** `contact_id`  ·  **Columns:** 8
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Individual intake facts (code, category, value, source) with a status and a blocks-progress flag.

- **Primary key:** `data_point_id`  ·  **Columns:** 10
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Request for the pet's records from a referring clinic, from authorization to receipt.

- **Primary key:** `request_id`  ·  **Columns:** 8
- **References:** `casework.case_file`, `hr.employee`, `party.referring_clinic`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Ready for Service checklist item per case: satisfied, who verified and when.

- **Primary key:** `case_id`, `item_no`  ·  **Columns:** 6
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| case_id | uuid | no | PK, FK to casework.case_file |
| item_no | smallint | no | PK |
| satisfied | boolean | no |  |
| verified_by | uuid | yes | FK to hr.employee |
| verified_at | timestamp with time zone | yes |  |
| note | text | yes |  |

### casework.safety_review

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Safety review of reported facts (for example a bite or access risk) with disposition and conditions.

- **Primary key:** `review_id`  ·  **Columns:** 9
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Clinical question put to a veterinarian during intake, with urgency and decision.

- **Primary key:** `vet_review_id`  ·  **Columns:** 7
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Complaint or concern from any source, with owner, resolution and a hold on surveys.

- **Primary key:** `complaint_id`  ·  **Columns:** 11
- **References:** `casework.case_file`, `comms.survey`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Outbound or inbound message record (channel, template, provider id, delivery status); body is stored by reference.

- **Primary key:** `message_id`  ·  **Columns:** 11
- **References:** `casework.case_file`, `party.client`, `party.referring_clinic`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** One survey instance sent for a case, with hashed access token, schedule and completion times.

- **Primary key:** `survey_id`  ·  **Columns:** 11
- **References:** `casework.case_file`, `comms.survey_template`, `party.referring_clinic`, `sched.team`
- **Referenced by:** `comms.complaint`, `comms.survey_response`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Question within a survey template, with position, kind and topic.

- **Primary key:** `question_id`  ·  **Columns:** 6
- **References:** `comms.survey_template`
- **Referenced by:** `comms.survey_response`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| question_id | uuid | no | PK |
| template_id | uuid | no | FK to comms.survey_template |
| position | smallint | no |  |
| prompt | text | no |  |
| kind | text | no |  |
| topic | text | yes |  |

### comms.survey_response

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Answer (score or text) to one question of one survey.

- **Primary key:** `survey_id`, `question_id`  ·  **Columns:** 4
- **References:** `comms.survey`, `comms.survey_question`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| survey_id | uuid | no | PK, FK to comms.survey |
| question_id | uuid | no | PK, FK to comms.survey_question |
| score | smallint | yes |  |
| answer_text | text | yes |  |

### comms.survey_template

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Versioned survey template with send delay and active flag.

- **Primary key:** `template_id`  ·  **Columns:** 5
- **References:** none outside itself
- **Referenced by:** `comms.survey`, `comms.survey_question`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Controlled-substance container (vial or bottle) with lot, expiry, balance, holder and DEA receiving references.

- **Primary key:** `container_id`  ·  **Columns:** 15
- **References:** `cs.drug_product`, `hr.employee`, `party.supplier`
- **Referenced by:** `cs.destruction`, `cs.discrepancy`, `cs.field_transfer`, `cs.inventory_count_line`, `cs.loss_report`, `cs.use_entry`, `inv.receipt`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Destruction of controlled-substance quantity, with method, witness and DEA Form 41 reference.

- **Primary key:** `destruction_id`  ·  **Columns:** 8
- **References:** `cs.container`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Open discrepancy found at reconciliation, with facts, escalation and resolution.

- **Primary key:** `discrepancy_id`  ·  **Columns:** 9
- **References:** `cs.container`, `cs.reconciliation`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Drug catalogue entry: schedule, concentration, NDC and storage temperature range.

- **Primary key:** `drug_product_id`  ·  **Columns:** 10
- **References:** none outside itself
- **Referenced by:** `cs.container`, `inv.item`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Daily transfer of a container to a veterinarian's vehicle, with starting balance, signed acceptance and return balance.

- **Primary key:** `transfer_id`  ·  **Columns:** 11
- **References:** `cs.container`, `hr.employee`, `sched.vehicle`
- **Referenced by:** `cs.reconciliation`, `cs.use_entry`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Header of an open- or close-of-business controlled-substance count, with counter and witness.

- **Primary key:** `count_id`  ·  **Columns:** 6
- **References:** `hr.employee`
- **Referenced by:** `cs.inventory_count_line`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| count_id | uuid | no | PK |
| count_type | text | no |  |
| counted_at | timestamp with time zone | no |  |
| counted_by | uuid | no | FK to hr.employee |
| witness_id | uuid | yes | FK to hr.employee |
| open_or_close_of_business | text | yes |  |

### cs.inventory_count_line

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Counted versus book quantity for one container in a count.

- **Primary key:** `count_id`, `container_id`  ·  **Columns:** 4
- **References:** `cs.container`, `cs.inventory_count`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| count_id | uuid | no | PK, FK to cs.inventory_count |
| container_id | uuid | no | PK, FK to cs.container |
| counted_quantity | numeric | no |  |
| book_quantity | numeric | no |  |

### cs.loss_report

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Loss or theft report with circumstances and DEA, police and Board of Pharmacy notifications.

- **Primary key:** `loss_report_id`  ·  **Columns:** 11
- **References:** `cs.container`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** End-of-day reconciliation of expected versus physical balance with the variance.

- **Primary key:** `reconciliation_id`  ·  **Columns:** 8
- **References:** `cs.field_transfer`, `hr.employee`
- **Referenced by:** `cs.discrepancy`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Approved controlled-substance or temperature-controlled storage area, with approved temperature range.

- **Primary key:** `storage_area_id`  ·  **Columns:** 7
- **References:** `hr.employee`, `sched.vehicle`
- **Referenced by:** `cs.temperature_excursion`, `cs.temperature_reading`, `custody.storage_location`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Period a storage area was outside its approved range, with peak, cause and disposition of affected containers.

- **Primary key:** `excursion_id`  ·  **Columns:** 10
- **References:** `cs.storage_area`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Time-stamped temperature and humidity reading from a logger device.

- **Primary key:** `reading_id`  ·  **Columns:** 6
- **References:** `cs.storage_area`, `platform.device`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| reading_id | bigint | no | PK |
| storage_area_id | uuid | no | FK to cs.storage_area |
| device_id | uuid | yes | FK to platform.device |
| read_at | timestamp with time zone | no |  |
| temp_c | numeric | no |  |
| humidity_pct | numeric | yes |  |

### cs.use_entry

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only ledger line for each draw, administration and waste, with running balance, witness and consent link.

- **Primary key:** `use_id`  ·  **Columns:** 14
- **References:** `cs.container`, `cs.field_transfer`, `hr.employee`, `party.patient`, `platform.device`, `visit.visit`
- **Referenced by:** `visit.medication_administration`
- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Aftercare case for one pet: current state (18 states), disposition plan, hold and hand-off acceptance.

- **Primary key:** `aftercare_id`  ·  **Columns:** 11
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** `custody.aftercare_gate`, `custody.aftercare_state_history`, `custody.memorial_item`, `custody.return_appointment`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Aftercare gate passed (number, who, when, evidence), including conditional passes.

- **Primary key:** `aftercare_id`, `gate_no`  ·  **Columns:** 6
- **References:** `custody.aftercare_case`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| aftercare_id | uuid | no | PK, FK to custody.aftercare_case |
| gate_no | smallint | no | PK |
| passed_at | timestamp with time zone | yes |  |
| passed_by | uuid | yes | FK to hr.employee |
| conditional | boolean | no |  |
| evidence_ref | text | yes |  |

### custody.aftercare_state_history

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only log of aftercare state changes with actor and reason.

- **Primary key:** `history_id`  ·  **Columns:** 7
- **References:** `custody.aftercare_case`, `hr.employee`
- **Referenced by:** none
- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Notification sent to the referring clinic about the case outcome.

- **Primary key:** `notification_id`  ·  **Columns:** 6
- **References:** `casework.case_file`, `party.referring_clinic`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| notification_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| clinic_id | uuid | no | FK to party.referring_clinic |
| kind | text | no |  |
| sent_at | timestamp with time zone | yes |  |
| channel | USER-DEFINED | yes |  |

### custody.crematory_transfer

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Hand-off of remains to a crematory on a route, with receipt reference and package condition.

- **Primary key:** `transfer_id`  ·  **Columns:** 7
- **References:** `hr.employee`, `party.crematory_partner`, `sched.route`
- **Referenced by:** `custody.crematory_transfer_item`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** One custody tag within a crematory transfer, with acceptance and completion references.

- **Primary key:** `transfer_id`, `tag_id`  ·  **Columns:** 5
- **References:** `custody.crematory_transfer`, `custody.custody_tag`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| transfer_id | uuid | no | PK, FK to custody.crematory_transfer |
| tag_id | uuid | no | PK, FK to custody.custody_tag |
| accepted_at | timestamp with time zone | yes |  |
| disposition_completed_at | timestamp with time zone | yes |  |
| crematory_record_ref | text | yes |  |

### custody.custody_event

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only chain-of-custody event for a tag: who, verified by, where, when, how.

- **Primary key:** `event_id`  ·  **Columns:** 13
- **References:** `custody.custody_tag`, `custody.storage_location`, `hr.employee`, `platform.device`
- **Referenced by:** none
- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Custody tag (code, business date, case, patient, cremation type) issued to travel with the remains.

- **Primary key:** `tag_id`  ·  **Columns:** 10
- **References:** `casework.case_file`, `hr.employee`, `party.patient`
- **Referenced by:** `custody.crematory_transfer_item`, `custody.custody_event`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Memorial item for an aftercare case (type, engraving, quality check), linked to inventory and price.

- **Primary key:** `memorial_item_id`  ·  **Columns:** 9
- **References:** `custody.aftercare_case`, `fin.price_item`, `hr.employee`, `inv.item`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Return of remains to the family: recipient, identity check, signature and tag match.

- **Primary key:** `release_id`  ·  **Columns:** 8
- **References:** `custody.return_appointment`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Scheduled return of remains (delivery or pick-up) with window, assignee and status.

- **Primary key:** `return_id`  ·  **Columns:** 8
- **References:** `custody.aftercare_case`, `hr.employee`, `sched.route_stop`
- **Referenced by:** `custody.release_record`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Place where remains are held (storage area or vehicle) for custody movements.

- **Primary key:** `location_id`  ·  **Columns:** 5
- **References:** `cs.storage_area`, `sched.vehicle`
- **Referenced by:** `custody.custody_event`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Status and retry log for syncing an entity to the accounting system.

- **Primary key:** `sync_id`  ·  **Columns:** 8
- **References:** none outside itself
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Invoice for a case with subtotal, tax, adjustments and amount due in cents.

- **Primary key:** `invoice_id`  ·  **Columns:** 10
- **References:** `casework.case_file`, `fin.quote`
- **Referenced by:** `fin.invoice_line`, `fin.payment`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Invoice line with quantity, unit price, tax code and tax.

- **Primary key:** `invoice_line_id`  ·  **Columns:** 8
- **References:** `fin.invoice`, `fin.price_item`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Payment against an invoice, with Stripe references, collector device and idempotency key.

- **Primary key:** `payment_id`  ·  **Columns:** 12
- **References:** `fin.invoice`, `hr.employee`, `platform.device`
- **Referenced by:** `fin.refund`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Approved exception to payment rules (kind, amount, approver authority, reason).

- **Primary key:** `exception_id`  ·  **Columns:** 8
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Price list entry per jurisdiction with SKU, tax code and effective dates.

- **Primary key:** `price_item_id`  ·  **Columns:** 10
- **References:** `ref.jurisdiction`
- **Referenced by:** `custody.memorial_item`, `fin.invoice_line`, `fin.quote_line`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Versioned quote for a case with total, tax, mandatory-fee disclosure and acceptance.

- **Primary key:** `quote_id`  ·  **Columns:** 11
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** `fin.invoice`, `fin.quote_line`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Quote line, optional or bundled, with price and tax.

- **Primary key:** `quote_line_id`  ·  **Columns:** 9
- **References:** `fin.price_item`, `fin.quote`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Refund against a payment, with approver and Stripe reference.

- **Primary key:** `refund_id`  ·  **Columns:** 8
- **References:** `fin.payment`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Employee availability or time-off window.

- **Primary key:** `availability_id`  ·  **Columns:** 5
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| availability_id | uuid | no | PK |
| employee_id | uuid | no | FK to hr.employee |
| starts_at | timestamp with time zone | no |  |
| ends_at | timestamp with time zone | no |  |
| kind | text | no |  |

### hr.credential

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Employee license or registration (type, jurisdiction, encrypted identifier, expiry, verification).

- **Primary key:** `credential_id`  ·  **Columns:** 8
- **References:** `hr.employee`, `ref.jurisdiction`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

### hr.dea_registration

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** DEA license control number for a veterinarian.

- **Primary key:** `employee_id`  ·  **Columns:** 2
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| employee_id | uuid | no | PK, FK to hr.employee |
| control_number | text | no |  |

### hr.employee

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Employee record linked to the identity provider; contact details and employment dates.

- **Primary key:** `employee_id`  ·  **Columns:** 17
- **References:** `hr.office`
- **Referenced by:** `casework.case_file`, `casework.case_state_history`, `casework.case_task`, `casework.contact_log`, `casework.intake_data_point`, `casework.records_request`, `casework.rfs_checklist`, `casework.safety_review`, `casework.vet_review`, `comms.complaint`, `cs.container`, `cs.destruction`, `cs.discrepancy`, `cs.field_transfer`, `cs.inventory_count`, `cs.loss_report`, `cs.reconciliation`, `cs.storage_area`, `cs.temperature_excursion`, `cs.use_entry`, `custody.aftercare_case`, `custody.aftercare_gate`, `custody.aftercare_state_history`, `custody.crematory_transfer`, `custody.custody_event`, `custody.custody_tag`, `custody.memorial_item`, `custody.release_record`, `custody.return_appointment`, `fin.payment`, `fin.payment_exception`, `fin.quote`, `fin.refund`, `hr.availability`, `hr.credential`, `hr.dea_registration`, `hr.employee_phone`, `hr.employee_role`, `hr.vet_licensure`, `inv.cycle_count`, `inv.daily_readiness`, `inv.kit`, `inv.purchase_order`, `inv.receipt`, `inv.stock_movement`, `platform.device`, `platform.document`, `platform.report_snapshot`, `platform.sync_conflict`, `ref.policy`, `sched.appointment`, `sched.route`, `sched.service_team`, `sched.shift_assignment`, `sched.team`, `visit.consent_record`, `visit.escalation`, `visit.guide_note`, `visit.incident_report`, `visit.medical_record`, `visit.medical_record_addendum`, `visit.medication_administration`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| employee_id | uuid | no | PK |
| hr_external_id | text | yes |  |
| idp_subject | text | yes |  |
| first_name | text | no |  |
| last_name | text | no |  |
| email | text | no |  |
| personal_email | text | yes |  |
| office_id | uuid | yes | FK to hr.office |
| street_address | text | yes |  |
| apt_suite | text | yes |  |
| city | text | yes |  |
| state_code | character | yes |  |
| zip5 | character | yes |  |
| mobile_e164 | text | yes |  |
| is_active | boolean | no |  |
| hired_on | date | yes |  |
| terminated_on | date | yes |  |

### hr.employee_phone

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Staff phone numbers.

- **Primary key:** `employee_phone_id`  ·  **Columns:** 5
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| employee_phone_id | uuid | no | PK |
| employee_id | uuid | no | FK to hr.employee |
| phone_e164 | text | no |  |
| label | text | no |  |
| is_primary | boolean | no |  |

### hr.employee_role

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Role granted to an employee with grant and revoke times (drives access control).

- **Primary key:** `employee_id`, `role`, `granted_at`  ·  **Columns:** 5
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| employee_id | uuid | no | PK, FK to hr.employee |
| role | USER-DEFINED | no | PK |
| granted_by | uuid | yes | FK to hr.employee |
| granted_at | timestamp with time zone | no | PK |
| revoked_at | timestamp with time zone | yes |  |

### hr.office

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Anamora office address and phone number.

- **Primary key:** `office_id`  ·  **Columns:** 9
- **References:** none outside itself
- **Referenced by:** `hr.employee`, `hr.office_service_area`, `sched.service_team`, `sched.shift`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| office_id | uuid | no | PK |
| name | text | no |  |
| street_address | text | no |  |
| suite | text | yes |  |
| city | text | no |  |
| state_code | character | no |  |
| zip5 | character | no |  |
| phone_e164 | text | yes |  |
| is_active | boolean | no |  |

### hr.office_service_area

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** County, city or neighborhood an office supports.

- **Primary key:** `area_id`  ·  **Columns:** 5
- **References:** `hr.office`
- **Referenced by:** `sched.service_team_area`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| area_id | uuid | no | PK |
| office_id | uuid | no | FK to hr.office |
| kind | text | no |  |
| name | text | no |  |
| state_code | character | no |  |

### hr.vet_licensure

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Veterinary credential and the state it is licensed in.

- **Primary key:** `licensure_id`  ·  **Columns:** 4
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| licensure_id | uuid | no | PK |
| employee_id | uuid | no | FK to hr.employee |
| credential | text | no |  |
| state_code | character | no |  |

## Schema inv


### inv.cycle_count

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Scheduled inventory cycle count with counter and approver.

- **Primary key:** `cycle_count_id`  ·  **Columns:** 6
- **References:** `hr.employee`, `inv.stock_location`
- **Referenced by:** `inv.cycle_count_line`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| cycle_count_id | uuid | no | PK |
| scheduled_for | date | no |  |
| stock_location_id | uuid | yes | FK to inv.stock_location |
| counted_by | uuid | yes | FK to hr.employee |
| approved_by | uuid | yes | FK to hr.employee |
| completed_at | timestamp with time zone | yes |  |

### inv.cycle_count_line

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Expected, counted and variance quantity per item and lot in a cycle count.

- **Primary key:** `cycle_count_id`, `item_id`  ·  **Columns:** 6
- **References:** `inv.cycle_count`, `inv.item`, `inv.lot`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| cycle_count_id | uuid | no | PK, FK to inv.cycle_count |
| item_id | uuid | no | PK, FK to inv.item |
| lot_id | uuid | yes | FK to inv.lot |
| expected_qty | numeric | no |  |
| counted_qty | numeric | no |  |
| variance_qty | numeric | yes |  |

### inv.daily_readiness

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Evening readiness check for tomorrow's vehicle: route, kits, vehicle, paperwork, sanitation and exceptions.

- **Primary key:** `readiness_id`  ·  **Columns:** 11
- **References:** `hr.employee`, `sched.vehicle`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Inventory item with SKU, unit cost, lot tracking, reorder point, par level and default supplier.

- **Primary key:** `item_id`  ·  **Columns:** 15
- **References:** `cs.drug_product`, `party.supplier`
- **Referenced by:** `custody.memorial_item`, `inv.cycle_count_line`, `inv.kit_line`, `inv.lot`, `inv.po_line`, `inv.stock_balance`, `inv.stock_movement`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Visit kit built for an appointment, with bag size and special-request items.

- **Primary key:** `kit_id`  ·  **Columns:** 7
- **References:** `hr.employee`, `inv.stock_location`, `sched.appointment`
- **Referenced by:** `inv.kit_line`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Item and quantity within a kit.

- **Primary key:** `kit_id`, `item_id`  ·  **Columns:** 3
- **References:** `inv.item`, `inv.kit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| kit_id | uuid | no | PK, FK to inv.kit |
| item_id | uuid | no | PK, FK to inv.item |
| quantity | numeric | no |  |

### inv.lot

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Lot of an item with lot number, expiry and quarantine flag.

- **Primary key:** `lot_id`  ·  **Columns:** 5
- **References:** `inv.item`
- **Referenced by:** `inv.cycle_count_line`, `inv.receipt`, `inv.stock_balance`, `inv.stock_movement`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| lot_id | uuid | no | PK |
| item_id | uuid | no | FK to inv.item |
| lot_number | text | no |  |
| expiry_date | date | yes |  |
| quarantined | boolean | no |  |

### inv.po_line

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Purchase-order line with ordered and received quantity and unit cost.

- **Primary key:** `po_line_id`  ·  **Columns:** 6
- **References:** `inv.item`, `inv.purchase_order`
- **Referenced by:** `inv.receipt`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| po_line_id | uuid | no | PK |
| po_id | uuid | no | FK to inv.purchase_order |
| item_id | uuid | no | FK to inv.item |
| quantity_ordered | numeric | no |  |
| quantity_received | numeric | no |  |
| unit_cost_cents | bigint | no |  |

### inv.purchase_order

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Purchase order to a supplier with status, approver and expected date.

- **Primary key:** `po_id`  ·  **Columns:** 9
- **References:** `hr.employee`, `party.supplier`
- **Referenced by:** `inv.po_line`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Receipt of goods against a PO line into a lot, linked to a controlled-substance container when applicable.

- **Primary key:** `receipt_id`  ·  **Columns:** 7
- **References:** `cs.container`, `hr.employee`, `inv.lot`, `inv.po_line`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Current quantity per item, location and lot.

- **Primary key:** `item_id`, `stock_location_id`, `lot_id`  ·  **Columns:** 4
- **References:** `inv.item`, `inv.lot`, `inv.stock_location`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| item_id | uuid | no | PK, FK to inv.item |
| stock_location_id | uuid | no | PK, FK to inv.stock_location |
| lot_id | uuid | no | PK, FK to inv.lot |
| quantity | numeric | no |  |

### inv.stock_location

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Stock location (shelf, room or vehicle).

- **Primary key:** `stock_location_id`  ·  **Columns:** 4
- **References:** `sched.vehicle`
- **Referenced by:** `inv.cycle_count`, `inv.kit`, `inv.stock_balance`, `inv.stock_movement`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| stock_location_id | uuid | no | PK |
| name | text | no |  |
| kind | text | no |  |
| vehicle_id | uuid | yes | FK to sched.vehicle |

### inv.stock_movement

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Ledger of stock movements between locations or to a visit, with type, quantity and mover.

- **Primary key:** `movement_id`  ·  **Columns:** 11
- **References:** `hr.employee`, `inv.item`, `inv.lot`, `inv.stock_location`, `visit.visit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Service or billing address with access notes, pet location, safety notes and encrypted access code.

- **Primary key:** `address_id`  ·  **Columns:** 16
- **References:** `party.client`
- **Referenced by:** `casework.case_file`
<!-- TABLE-ENTRY:END -->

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

### party.authorized_representative

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Person other than the client (co-owner or representative) authorized to act for the pet, with email, role and SMS willingness.

- **Primary key:** `representative_id`  ·  **Columns:** 9
- **References:** `party.client`
- **Referenced by:** `party.authorized_representative_phone`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| representative_id | uuid | no | PK |
| client_id | uuid | no | FK to party.client |
| first_name | text | no |  |
| last_name | text | no |  |
| email | text | yes |  |
| role | text | no |  |
| sms_ok | boolean | no |  |
| notes | text | yes |  |
| created_at | timestamp with time zone | no |  |

### party.authorized_representative_phone

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Phone number of an authorized representative with its identifier (Home, Mobile, Work, Other) and a primary flag.

- **Primary key:** `representative_phone_id`  ·  **Columns:** 5
- **References:** `party.authorized_representative`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| representative_phone_id | uuid | no | PK |
| representative_id | uuid | no | FK to party.authorized_representative |
| phone_e164 | text | no |  |
| label | USER-DEFINED | no |  |
| is_primary | boolean | no |  |

### party.client

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Client (pet owner) contact record with channel preferences and consent times; supports anonymization.

- **Primary key:** `client_id`  ·  **Columns:** 14
- **References:** `ref.jurisdiction`
- **Referenced by:** `casework.case_file`, `comms.message`, `party.address`, `party.authorized_representative`, `party.client_comm_pref`, `party.client_phone`, `party.patient`, `platform.privacy_request`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| client_id | uuid | no | PK |
| jurisdiction_id | uuid | yes | FK to ref.jurisdiction |
| first_name | text | no |  |
| last_name | text | no |  |
| display_name | text | yes |  |
| email | text | yes |  |
| preferred_channel | USER-DEFINED | yes |  |
| language_code | text | no |  |
| accommodations | text | yes |  |
| sms_consent_at | timestamp with time zone | yes |  |
| email_consent_at | timestamp with time zone | yes |  |
| do_not_survey | boolean | no |  |
| created_at | timestamp with time zone | no |  |
| anonymized_at | timestamp with time zone | yes |  |

### party.client_comm_pref

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Client choice, per channel (email or SMS) and message type, of what Anamora may send.

- **Primary key:** `client_id`, `channel`, `topic`  ·  **Columns:** 5
- **References:** `party.client`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| client_id | uuid | no | PK, FK to party.client |
| channel | text | no | PK |
| topic | text | no | PK |
| opted_in | boolean | no |  |
| updated_at | timestamp with time zone | no |  |

### party.client_phone

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Client phone number with its identifier (Home, Mobile, Work, Other) and a primary flag; one primary per client.

- **Primary key:** `client_phone_id`  ·  **Columns:** 5
- **References:** `party.client`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| client_phone_id | uuid | no | PK |
| client_id | uuid | no | FK to party.client |
| phone_e164 | text | no |  |
| label | USER-DEFINED | no |  |
| is_primary | boolean | no |  |

### party.clinic_contact

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Named contact at a referring clinic.

- **Primary key:** `clinic_contact_id`  ·  **Columns:** 6
- **References:** `party.referring_clinic`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| clinic_contact_id | uuid | no | PK |
| clinic_id | uuid | no | FK to party.referring_clinic |
| name | text | no |  |
| role_title | text | yes |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |

### party.crematory_partner

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Crematory partner with license reference and integration mode.

- **Primary key:** `crematory_id`  ·  **Columns:** 7
- **References:** none outside itself
- **Referenced by:** `custody.crematory_transfer`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Pet (patient) record: species, breed, weight, mobility and behavior notes, microchip and regular clinic.

- **Primary key:** `patient_id`  ·  **Columns:** 19
- **References:** `party.client`, `party.referring_clinic`, `party.veterinarian`, `ref.sex`, `ref.species`
- **Referenced by:** `casework.case_file`, `cs.use_entry`, `custody.custody_tag`, `party.patient_breed`, `sched.appointment`, `visit.medical_record`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| patient_id | uuid | no | PK |
| client_id | uuid | no | FK to party.client |
| name | text | no |  |
| species_code | text | no | FK to ref.species |
| sex_code | text | yes | FK to ref.sex |
| is_neutered | boolean | yes |  |
| birth_date | date | yes |  |
| age_years_est | numeric | yes |  |
| weight_kg | numeric | yes |  |
| weight_source | USER-DEFINED | yes |  |
| weight_basis | text | yes |  |
| weight_reported_at | date | yes |  |
| coat_description | text | yes |  |
| behavior_history | text | yes |  |
| mobility_notes | text | yes |  |
| microchip_no | text | yes |  |
| regular_clinic_id | uuid | yes | FK to party.referring_clinic |
| primary_veterinarian_id | uuid | yes | FK to party.veterinarian |
| created_at | timestamp with time zone | no |  |

### party.patient_breed

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Breed of a pet: a primary breed and an optional second breed; Unknown is the default.

- **Primary key:** `patient_id`, `breed_id`  ·  **Columns:** 3
- **References:** `party.patient`, `ref.breed`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| patient_id | uuid | no | PK, FK to party.patient |
| breed_id | uuid | no | PK, FK to ref.breed |
| is_primary | boolean | no |  |

### party.referring_clinic

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Referring veterinary clinic with contact and relationship notes.

- **Primary key:** `clinic_id`  ·  **Columns:** 14
- **References:** none outside itself
- **Referenced by:** `casework.case_file`, `casework.records_request`, `comms.message`, `comms.survey`, `custody.clinic_notification`, `party.clinic_contact`, `party.patient`, `party.veterinarian`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| clinic_id | uuid | no | PK |
| name | text | no |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |
| street_address | text | yes |  |
| suite | text | yes |  |
| city | text | yes |  |
| state | character | no |  |
| zip_code | text | yes |  |
| website | text | yes |  |
| fax_or_portal | text | yes |  |
| relationship_notes | text | yes |  |
| source_note | text | yes |  |
| is_active | boolean | no |  |

### party.supplier

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Supplier, including whether it is DEA registered, with accounting vendor id.

- **Primary key:** `supplier_id`  ·  **Columns:** 7
- **References:** none outside itself
- **Referenced by:** `cs.container`, `inv.item`, `inv.purchase_order`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| supplier_id | uuid | no | PK |
| name | text | no |  |
| dea_registered | boolean | no |  |
| contact_email | text | yes |  |
| contact_phone | text | yes |  |
| accounting_vendor_id | text | yes |  |
| lead_time_days | integer | yes |  |

### party.veterinarian

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Referral veterinarian directory entry (name, clinic, contact), selectable at intake or added by the care coordinator.

- **Primary key:** `veterinarian_id`  ·  **Columns:** 10
- **References:** `party.referring_clinic`
- **Referenced by:** `casework.case_file`, `party.patient`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| veterinarian_id | uuid | no | PK |
| clinic_id | uuid | yes | FK to party.referring_clinic |
| first_name | text | no |  |
| last_name | text | no |  |
| credentials | text | yes |  |
| phone_e164 | text | yes |  |
| email | text | yes |  |
| notes | text | yes |  |
| is_active | boolean | no |  |
| created_at | timestamp with time zone | no |  |

## Schema platform


### platform.audit_log

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only, hash-chained audit trail of actions with before and after data.

- **Primary key:** `audit_id`  ·  **Columns:** 11
- **References:** none outside itself
- **Referenced by:** none
- **Integrity:** append-only; UPDATE and DELETE are rejected by trigger `platform.forbid_mutation`.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Registered phone or tablet or printer with capabilities, versions and remote-wipe time.

- **Primary key:** `device_id`  ·  **Columns:** 9
- **References:** `hr.employee`
- **Referenced by:** `cs.temperature_reading`, `cs.use_entry`, `custody.custody_event`, `fin.payment`, `platform.sync_conflict`, `visit.consent_record`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Stored document reference (storage key, SHA-256, type) with retention date.

- **Primary key:** `document_id`  ·  **Columns:** 9
- **References:** `casework.case_file`, `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Log of calls to external systems with status and error code; no PHI.

- **Primary key:** `log_id`  ·  **Columns:** 9
- **References:** none outside itself
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Transactional outbox event waiting to be published to integrations.

- **Primary key:** `event_id`  ·  **Columns:** 8
- **References:** none outside itself
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Client privacy request (access, deletion) with due date, outcome and legal hold.

- **Primary key:** `request_id`  ·  **Columns:** 8
- **References:** `party.client`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Frozen report output for a period, for reproducible management and compliance reports.

- **Primary key:** `snapshot_id`  ·  **Columns:** 7
- **References:** `hr.employee`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Stripe webhook event id, used to process each event once.

- **Primary key:** `stripe_event_id`  ·  **Columns:** 4
- **References:** none outside itself
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| stripe_event_id | text | no | PK |
| event_type | text | no |  |
| received_at | timestamp with time zone | no |  |
| processed_at | timestamp with time zone | yes |  |

### platform.sync_conflict

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Offline sync conflict with both versions kept until a person resolves it.

- **Primary key:** `conflict_id`  ·  **Columns:** 8
- **References:** `hr.employee`, `platform.device`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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


### ref.appointment_type

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** List of schedulable services (Euthanasia, Aftercare Delivery).

- **Primary key:** `type_code`  ·  **Columns:** 4
- **References:** none outside itself
- **Referenced by:** `sched.appointment`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| type_code | text | no | PK |
| label | text | no |  |
| default_minutes | integer | yes |  |
| is_active | boolean | no |  |

### ref.breed

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Breed list per species, including Unknown; loaded from provided tables.

- **Primary key:** `breed_id`  ·  **Columns:** 9
- **References:** `ref.species`
- **Referenced by:** `party.patient_breed`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| breed_id | uuid | no | PK |
| species_code | text | no | FK to ref.species |
| name | text | no |  |
| is_unknown | boolean | no |  |
| size_band | text | yes |  |
| adult_weight_min_kg | numeric | yes |  |
| adult_weight_max_kg | numeric | yes |  |
| source_note | text | yes |  |
| is_active | boolean | no |  |

### ref.jurisdiction

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Tree of jurisdictions (country, state, metro, county) via parent id.

- **Primary key:** `jurisdiction_id`  ·  **Columns:** 6
- **References:** none outside itself
- **Referenced by:** `casework.case_file`, `fin.price_item`, `hr.credential`, `party.client`, `ref.policy`, `ref.service_region`, `ref.tax_code`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| jurisdiction_id | uuid | no | PK |
| parent_id | uuid | yes | FK to ref.jurisdiction |
| level | USER-DEFINED | no |  |
| code | text | no |  |
| name | text | no |  |
| is_active | boolean | no |  |

### ref.policy

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Dated, approved policy rule per jurisdiction (value as JSON with citation).

- **Primary key:** `policy_id`  ·  **Columns:** 10
- **References:** `hr.employee`, `ref.jurisdiction`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** ZIP codes within a service region, with county.

- **Primary key:** `service_region_id`, `zip5`  ·  **Columns:** 3
- **References:** `ref.service_region`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| service_region_id | uuid | no | PK, FK to ref.service_region |
| zip5 | character | no | PK |
| county | text | yes |  |

### ref.service_region

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Service region with launch date and active flag.

- **Primary key:** `service_region_id`  ·  **Columns:** 5
- **References:** `ref.jurisdiction`
- **Referenced by:** `ref.service_area_zip`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| service_region_id | uuid | no | PK |
| jurisdiction_id | uuid | no | FK to ref.jurisdiction |
| name | text | no |  |
| launch_date | date | yes |  |
| is_active | boolean | no |  |

### ref.sex

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** List of pet sex values (Female, Male).

- **Primary key:** `sex_code`  ·  **Columns:** 4
- **References:** none outside itself
- **Referenced by:** `party.patient`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| sex_code | text | no | PK |
| label | text | no |  |
| sort_order | integer | no |  |
| is_active | boolean | no |  |

### ref.species

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** List of species (Canine, Feline).

- **Primary key:** `species_code`  ·  **Columns:** 4
- **References:** none outside itself
- **Referenced by:** `party.patient`, `ref.breed`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| species_code | text | no | PK |
| label | text | no |  |
| sort_order | integer | no |  |
| is_active | boolean | no |  |

### ref.tax_code

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Tax code and rate in basis points per jurisdiction with effective dates.

- **Primary key:** `tax_code_id`  ·  **Columns:** 8
- **References:** `ref.jurisdiction`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Appointment window with status, hold expiry and conditions.

- **Primary key:** `appointment_id`  ·  **Columns:** 16
- **References:** `casework.case_file`, `hr.employee`, `party.patient`, `ref.appointment_type`, `sched.service_team`, `sched.team`
- **Referenced by:** `inv.kit`, `sched.route_stop`, `visit.visit`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| appointment_id | uuid | no | PK |
| case_id | uuid | no | FK to casework.case_file |
| team_id | uuid | yes | FK to sched.team |
| window_start | timestamp with time zone | no |  |
| window_end | timestamp with time zone | no |  |
| service_team_id | uuid | yes | FK to sched.service_team |
| patient_id | uuid | yes | FK to party.patient |
| appointment_type | text | yes | FK to ref.appointment_type |
| duration_minutes | integer | yes |  |
| travel_minutes | integer | no |  |
| employee_id | uuid | yes | FK to hr.employee |
| status | USER-DEFINED | no |  |
| hold_expires_at | timestamp with time zone | yes |  |
| conditions | text | yes |  |
| is_emergency | boolean | no |  |
| created_at | timestamp with time zone | no |  |

### sched.route

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Daily route for a team with draft and approval and optimizer version.

- **Primary key:** `route_id`  ·  **Columns:** 8
- **References:** `hr.employee`, `sched.team`
- **Referenced by:** `custody.crematory_transfer`, `sched.route_stop`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Ordered stop on a route with planned and actual times and override reason.

- **Primary key:** `route_stop_id`  ·  **Columns:** 9
- **References:** `sched.appointment`, `sched.route`
- **Referenced by:** `custody.return_appointment`
<!-- TABLE-ENTRY:END -->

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

### sched.service_team

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Anamora service team (for example Aster, Birch, Cedar) with its display color for the schedule.

- **Primary key:** `service_team_id`  ·  **Columns:** 7
- **References:** `hr.employee`, `hr.office`
- **Referenced by:** `casework.case_file`, `sched.appointment`, `sched.service_team_area`, `sched.shift_assignment`, `sched.team`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| service_team_id | uuid | no | PK |
| name | text | no |  |
| color_hex | text | yes |  |
| is_active | boolean | no |  |
| office_id | uuid | yes | FK to hr.office |
| guide_id | uuid | yes | FK to hr.employee |
| veterinarian_id | uuid | yes | FK to hr.employee |

### sched.service_team_area

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Service area covered by a field team.

- **Primary key:** `service_team_id`, `area_id`  ·  **Columns:** 2
- **References:** `hr.office_service_area`, `sched.service_team`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| service_team_id | uuid | no | PK, FK to sched.service_team |
| area_id | uuid | no | PK, FK to hr.office_service_area |

### sched.shift

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Working hours, regular or on-call, drawn by Operations for a role (field team, care coordinator, operations or aftercare) at an office.

- **Primary key:** `shift_id`  ·  **Columns:** 7
- **References:** `hr.office`
- **Referenced by:** `sched.shift_assignment`, `sched.shift_date`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| shift_id | uuid | no | PK |
| office_id | uuid | no | FK to hr.office |
| shift_role | text | no |  |
| start_time | time without time zone | no |  |
| end_time | time without time zone | no |  |
| is_on_call | boolean | no |  |
| is_active | boolean | no |  |

### sched.shift_assignment

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** A field team or staff member placed on a shift for one date.

- **Primary key:** `assignment_id`  ·  **Columns:** 5
- **References:** `hr.employee`, `sched.service_team`, `sched.shift`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| assignment_id | uuid | no | PK |
| shift_id | uuid | no | FK to sched.shift |
| service_date | date | no |  |
| service_team_id | uuid | yes | FK to sched.service_team |
| employee_id | uuid | yes | FK to hr.employee |

### sched.shift_date

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** A date on which a shift applies.

- **Primary key:** `shift_id`, `service_date`  ·  **Columns:** 2
- **References:** `sched.shift`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| shift_id | uuid | no | PK, FK to sched.shift |
| service_date | date | no | PK |

### sched.team

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Daily team: Guide, veterinarian and vehicle for a service date.

- **Primary key:** `team_id`  ·  **Columns:** 6
- **References:** `hr.employee`, `sched.service_team`, `sched.vehicle`
- **Referenced by:** `comms.survey`, `sched.appointment`, `sched.route`, `visit.visit`
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| team_id | uuid | no | PK |
| service_date | date | no |  |
| guide_id | uuid | no | FK to hr.employee |
| veterinarian_id | uuid | no | FK to hr.employee |
| vehicle_id | uuid | yes | FK to sched.vehicle |
| service_team_id | uuid | yes | FK to sched.service_team |

### sched.vehicle

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Service vehicle with encrypted plate, locked controlled-substance storage and temperature logger flags.

- **Primary key:** `vehicle_id`  ·  **Columns:** 6
- **References:** none outside itself
- **Referenced by:** `cs.field_transfer`, `cs.storage_area`, `custody.storage_location`, `inv.daily_readiness`, `inv.stock_location`, `sched.team`
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Signed consent with template version, signer, authority check, signature image and witness.

- **Primary key:** `consent_id`  ·  **Columns:** 11
- **References:** `hr.employee`, `platform.device`, `visit.visit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Escalation raised during a visit to the Medical Director, with guidance and resolution.

- **Primary key:** `escalation_id`  ·  **Columns:** 8
- **References:** `hr.employee`, `visit.visit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Guide's note on memorial activities, family notes and pauses completed.

- **Primary key:** `guide_note_id`  ·  **Columns:** 7
- **References:** `hr.employee`, `visit.visit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Incident report for a visit or case, with escalation and closure.

- **Primary key:** `incident_id`  ·  **Columns:** 9
- **References:** `casework.case_file`, `hr.employee`, `visit.visit`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Clinical record for the visit; locks when signed (changes then use addenda).

- **Primary key:** `medical_record_id`  ·  **Columns:** 16
- **References:** `hr.employee`, `party.patient`, `visit.visit`
- **Referenced by:** `visit.medical_record_addendum`, `visit.medication_administration`, `visit.records_release`
- **Integrity:** Locked once signed (trigger `trg_med_record_lock`); later changes are addenda.
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Append-only addendum to a signed medical record.

- **Primary key:** `addendum_id`  ·  **Columns:** 5
- **References:** `hr.employee`, `visit.medical_record`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| addendum_id | uuid | no | PK |
| medical_record_id | uuid | no | FK to visit.medical_record |
| author_id | uuid | no | FK to hr.employee |
| body | text | no |  |
| created_at | timestamp with time zone | no |  |

### visit.medication_administration

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Medication given during the visit, linked to the controlled-substance use entry.

- **Primary key:** `administration_id`  ·  **Columns:** 9
- **References:** `cs.use_entry`, `hr.employee`, `visit.medical_record`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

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

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** Request to release the medical record, with due date and release time.

- **Primary key:** `release_id`  ·  **Columns:** 6
- **References:** `visit.medical_record`
- **Referenced by:** none
<!-- TABLE-ENTRY:END -->

| Column | Type | Null | Key |
|---|---|---|---|
| release_id | uuid | no | PK |
| medical_record_id | uuid | no | FK to visit.medical_record |
| requested_by_name | text | no |  |
| requested_at | timestamp with time zone | no |  |
| due_at | timestamp with time zone | yes |  |
| released_at | timestamp with time zone | yes |  |

### visit.visit

<!-- TABLE-ENTRY:BEGIN -->
**Purpose.** In-home visit with arrival and departure, participants, offline capture and sync time.

- **Primary key:** `visit_id`  ·  **Columns:** 13
- **References:** `casework.case_file`, `sched.appointment`, `sched.team`
- **Referenced by:** `cs.use_entry`, `inv.stock_movement`, `visit.consent_record`, `visit.escalation`, `visit.guide_note`, `visit.incident_report`, `visit.medical_record`
<!-- TABLE-ENTRY:END -->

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
