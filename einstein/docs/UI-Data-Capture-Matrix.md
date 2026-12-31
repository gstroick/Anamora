# Einstein UI Data Capture Matrix

This document maps every data element in the Einstein schema (121 tables) to the role and screen that captures it, and lists the fields added in the December 2026 intake and scheduling update. The map is held in code as `einstein-ui/src/capture-map.js`, and a test fails if any table has no capture path or system reason.

## Fields added for the care coordinator

| Requirement | Where it is stored | Screen |
|---|---|---|
| Client first and last name | `party.client.first_name`, `last_name` | New inquiry, Edit client and pet |
| Home and service address (street, suite or apartment, city, state, ZIP) | `party.address` rows, purpose `home` and `service_location`; `casework.case_file.service_address_id` points at the home row when the two are the same | New inquiry |
| Phone numbers with identifier (Home, Mobile, Work, Other) and Primary | `party.client_phone`; one primary per client | New inquiry. Saved numbers plus one blank row, Add button enabled once the blank row is used |
| Communication preferences (email and SMS, same four topics: appointment notifications, reminders, post-visit surveys, Pet Parent Resources; all checked by default; SMS goes to the primary phone) | `party.client_comm_pref` | New inquiry |
| Authorized representatives (name, email, phones, role Co-Owner or Representative, notes, SMS willingness) | `party.authorized_representative`, `party.authorized_representative_phone` | New inquiry. Saved entries plus one blank entry, Add button |
| Primary and referring veterinarian | `party.veterinarian` (list, add new), `party.patient.primary_veterinarian_id`, `casework.case_file.referring_veterinarian_id` | New inquiry |
| Urgency date and time range | `casework.case_file.urgency_start`, `urgency_end` | Removed from New inquiry (columns kept; existing values are preserved on edit) |
| Species (Canine, Feline) | `ref.species`, `party.patient.species_code` | New inquiry |
| Sex (Female, Male) | `ref.sex`, `party.patient.sex_code` | New inquiry |
| Breed, with Unknown as default | `ref.breed`, `party.patient_breed` | New inquiry |
| Weight in lbs or kg, Actual or Estimated; stored in kilograms only | `party.patient.weight_kg`, `weight_basis` (actual or estimated) | New inquiry |
| Estimated age in years (date of birth, months, neutered status, coat, mobility notes and microchip removed from the form; mobility notes are now part of behavior history) | `party.patient.age_years_est`, `behavior_history` | New inquiry |
| Preferred Anamora team | `casework.case_file.preferred_service_team_id` | New inquiry |
| Service schedule, add appointment | `sched.appointment`, `sched.service_team`, `ref.appointment_type` | Schedule |
| Inventory expiry for drugs only | `inv.lot.expiry_date`; trigger `trg_lot_expiry` | Operations, Inventory |

## Fields added for guided intake and scheduling

| Requirement | Where it is stored | Screen |
|---|---|---|
| Anamora office, phone and service areas (county, city, neighborhood) | `hr.office`, `hr.office_service_area` | Operations, Office |
| Staff address, phones, personal and Anamora email | `hr.employee`, `hr.employee_phone` | Operations, Staff |
| Veterinarian licensures by state and DEA control number | `hr.vet_licensure`, `hr.dea_registration` (encrypt at rest in production) | Operations, Staff |
| Field team (one Guide, one Veterinarian, service areas) | `sched.service_team`, `sched.service_team_area` | Operations, Field teams |
| Shift hours by role, regular and on-call | `sched.shift` | Operations, Shifts |
| Dates each shift applies to | `sched.shift_date` | Operations, Shifts |
| Field teams and staff placed on a shift by date | `sched.shift_assignment` | Operations, Shifts |
| Emergency visit marker | `sched.appointment.is_emergency` | Schedule, New inquiry |
| Travel time before a visit (default 30 minutes, adjustable) | `sched.appointment.travel_minutes` | Schedule, New inquiry, Aftercare visits |
| Aftercare Coordinator visit to a family (up to 10 minutes) | `sched.appointment.employee_id` | Schedule, Aftercare: Visits |
| Availability in half-hour intervals: available, scheduled, on-call, vacation, unavailable | `hr.availability` | Operations, Staff schedule |
| Intake data points from the Intake Data Reference, in the Desktop Procedure sequence | `casework.intake_data_point` plus the case, client, patient and appointment tables | Customer care, New inquiry (7 windows) |

## Role views of captured data

| Role | What is shown from other roles |
|---|---|
| Guide | Family names, primary phone, service address, access notes, pet species, sex, breed, weight, preferred team |
| Veterinarian | Pet identity and weight, referring and primary veterinarian, intake notes, behavior and mobility notes |
| Operations | Route stops with primary phone, service address, access notes |
| Aftercare | Family and pet identity card with primary phone |
| Management | Data screen with the table list, capture role, SQL download and CSV import for breeds and referral veterinarians |

UI workflow states map to the schema `intake_state` enum through `UI_TO_SCHEMA` in `einstein-ui/src/store.js`.

## Assumptions

- The referral veterinarian table and the breed tables were not received. The seed lists are placeholders; load the real tables with the CSV import on the Management Data screen.
- Weight conversion uses 1 lb = 0.45359237 kg, rounded to two decimals.
- Multiple primary phones are normalized to one.
- Appointment durations are 15, 30, 45 and 60 minutes.
- Data lives in memory in the browser preview; refreshing resets it. Download SQL exports the current data.

## Tables by role

| Role | Screen | Tables |
|---|---|---|
| Customer care | Cases, New inquiry, Case detail, Schedule | `party.client`, `party.client_phone`, `party.client_comm_pref`, `party.address`, `party.authorized_representative`, `party.authorized_representative_phone`, `party.patient`, `party.patient_breed`, `party.veterinarian`, `party.referring_clinic`, `casework.case_file`, `casework.contact_log`, `casework.case_task`, `casework.intake_data_point`, `casework.rfs_checklist`, `fin.quote`, `fin.quote_line`, `sched.appointment` |
| Operations | Inventory, Readiness and logs, Route | `inv.item`, `inv.lot`, `inv.stock_balance`, `inv.stock_movement`, `inv.daily_readiness`, `cs.temperature_reading` |
| Guide | Visit (arrival, consent, notes, payment, custody tag) | `visit.visit`, `visit.consent_record`, `visit.guide_note`, `custody.custody_tag`, `fin.invoice`, `fin.invoice_line`, `fin.payment` |
| Veterinarian | Clinical record, controlled substances | `visit.medical_record`, `visit.medical_record_addendum`, `visit.medication_administration`, `cs.use_entry`, `cs.reconciliation` |
| Aftercare | Pipeline and Aftercare case | `custody.aftercare_case`, `custody.aftercare_gate`, `custody.custody_event` |

## Records screens (schema-driven forms)

| Role | Group | Tables |
|---|---|---|
| Customer care | Clinics and veterinarians | `party.veterinarian`, `party.referring_clinic`, `party.clinic_contact` |
| Customer care | Case work | `casework.vet_review`, `casework.safety_review`, `casework.records_request` |
| Customer care | Messages and requests | `comms.message`, `comms.complaint`, `platform.privacy_request` |
| Operations | Inventory | `inv.stock_location`, `inv.kit`, `inv.kit_line`, `inv.purchase_order`, `inv.po_line`, `inv.receipt`, `inv.cycle_count`, `inv.cycle_count_line`, `party.supplier` |
| Operations | Fleet and routes | `sched.vehicle`, `sched.team`, `sched.route`, `sched.route_stop`, `hr.availability` |
| Operations | Shifts | `sched.shift`, `sched.shift_date`, `sched.shift_assignment` |
| Operations | Storage and temperature | `cs.storage_area`, `cs.temperature_excursion` |
| Guide | Visit follow-up | `visit.incident_report`, `visit.escalation` |
| Guide | Device | `platform.device` |
| Veterinarian | Controlled substances | `cs.drug_product`, `cs.container`, `cs.field_transfer`, `cs.inventory_count`, `cs.inventory_count_line`, `cs.destruction`, `cs.loss_report` |
| Veterinarian | Clinical follow-up | `visit.records_release`, `visit.escalation`, `visit.incident_report`, `casework.vet_review` |
| Aftercare | Custody | `custody.custody_event`, `custody.custody_tag`, `custody.storage_location`, `custody.crematory_transfer`, `custody.crematory_transfer_item`, `party.crematory_partner` |
| Aftercare | Family return | `custody.memorial_item`, `custody.return_appointment`, `custody.release_record`, `custody.clinic_notification` |
| Management | People | `hr.employee`, `hr.employee_role`, `hr.credential`, `hr.availability` |
| Management | Finance | `fin.price_item`, `fin.payment_exception`, `fin.refund`, `fin.invoice`, `fin.payment` |
| Management | Surveys and feedback | `comms.survey_template`, `comms.survey_question`, `comms.survey`, `comms.survey_response`, `comms.complaint`, `platform.privacy_request`, `platform.document` |
| Management | Reference lists | `ref.species`, `ref.sex`, `ref.breed`, `ref.appointment_type`, `sched.service_team`, `ref.jurisdiction`, `ref.service_region`, `ref.service_area_zip`, `ref.tax_code`, `ref.policy`, `party.supplier`, `party.crematory_partner` |

## Written by the system

| Table | Reason |
|---|---|
| `casework.case_state_history` | Written automatically each time a case changes state. |
| `custody.aftercare_state_history` | Written automatically each time an aftercare case changes state. |
| `platform.audit_log` | Hash-chained, signed audit trail written by the platform. |
| `platform.outbox_event` | Integration queue written by the platform. |
| `platform.stripe_webhook_event` | Received from the payment processor. |
| `platform.integration_log` | Written by integrations. |
| `platform.sync_conflict` | Created when offline edits collide. |
| `platform.report_snapshot` | Generated by reports. |
| `fin.accounting_sync` | Written by the accounting export. |
| `cs.discrepancy` | Raised by a database trigger when a controlled-substance count does not reconcile. |
