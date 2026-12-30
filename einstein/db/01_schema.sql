-- =====================================================================
-- Einstein (Anamora) PostgreSQL schema  --  version 0.1 draft
-- Target: PostgreSQL 15+.  All timestamps are timestamptz (UTC).
-- Money is stored as integer cents (bigint) in USD.  IDs are UUID v4.
-- Sources: Anamora Intake/In-Home/Aftercare/Operations/Veterinarian manuals,
--          Einstein Requirements Specification v0.1 (requirement IDs in comments).
-- Excluded by design (PR): telemedicine, boarding, prescriptions, laboratory.
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid(), digest()
DO $$ BEGIN NULL; END $$;

CREATE SCHEMA ref;       -- jurisdictions, policy, reference data   (ARC-2, ARC-9)
CREATE SCHEMA hr;        -- employees, roles, credentials            (INT-A3)
CREATE SCHEMA party;     -- clients, patients, clinics, partners     (INT-2..4)
CREATE SCHEMA casework;  -- case file, intake, states, tasks         (INT-1..13)
CREATE SCHEMA sched;     -- teams, vehicles, appointments, routes    (SCH-*)
CREATE SCHEMA visit;     -- visit, consent, medical record           (VIS-*)
CREATE SCHEMA cs;        -- controlled substances, temperature       (CS-*)
CREATE SCHEMA custody;   -- tags, custody events, aftercare          (COC-*, AFT-*)
CREATE SCHEMA fin;       -- pricing, quotes, invoices, payments      (PAY-*)
CREATE SCHEMA inv;       -- inventory and procurement                (INV-*)
CREATE SCHEMA comms;     -- messages, surveys, complaints            (SUR-*, ADM-1)
CREATE SCHEMA platform;  -- audit, outbox, devices, privacy          (SEC-*)

-- ---------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------
CREATE TYPE ref.jurisdiction_level AS ENUM ('country','state','county','city','service_region');
CREATE TYPE party.phone_label AS ENUM ('home','mobile','work','other');   -- UI-CC-1d
CREATE TYPE hr.role_code AS ENUM ('care_coordinator','guide','veterinarian','aftercare','operations',
  'management','medical_director','dea_registrant','compliance_owner','admin');
-- Intake primary states (IN section 14)
CREATE TYPE casework.intake_state AS ENUM ('new_inquiry','attempting_contact','connected_intake_in_progress',
  'decision_support_active','awaiting_family','awaiting_vet_records','awaiting_vet_review','safety_review_required',
  'routing_availability_review','visit_offered_awaiting_acceptance','scheduled_conditions_pending','ready_for_service',
  'unable_to_serve_referred','cancelled','closed_no_current_action');
-- Aftercare states (AC Appendix A.3)
CREATE TYPE custody.aftercare_state AS ENUM ('handoff_pending','handoff_review','conditionally_accepted','aftercare_accepted',
  'awaiting_crematorium_acceptance','crematorium_custody_accepted','disposition_in_process','disposition_complete',
  'memorialization_in_process','awaiting_return_from_partner','received_for_reconciliation','quality_review',
  'rework_required','ready_for_family_return','family_return_scheduled','family_release_complete','closure_review',
  'aftercare_complete');
CREATE TYPE custody.hold_type AS ENUM ('identity','authorization','custody','family_decision_pending','partner_delay');
CREATE TYPE casework.data_status AS ENUM ('known','unknown','not_applicable','pending_family','pending_records','requires_review');
CREATE TYPE casework.data_source AS ENUM ('family','clinic_report','clinic_record','anamora_decision','system');
CREATE TYPE casework.task_status AS ENUM ('open','in_progress','blocked','done','cancelled');
CREATE TYPE sched.appointment_status AS ENUM ('offered','held','scheduled','confirmed','in_progress','completed','cancelled','no_access');
CREATE TYPE visit.visit_status AS ENUM ('planned','en_route','arrived','in_progress','death_confirmed','departed','documented','closed');
CREATE TYPE cs.schedule_class AS ENUM ('II','III','IV','V');
CREATE TYPE cs.container_status AS ENUM ('in_storage','checked_out','returned','quarantined','empty','destroyed','lost','locked_discrepancy');
CREATE TYPE cs.use_type AS ENUM ('administration','waste','breakage','spillage');
CREATE TYPE custody.custody_event_type AS ENUM ('death_confirmed','tag_verified','transfer_to_vehicle','vehicle_to_facility',
  'facility_intake','storage_move','facility_to_crematory','crematory_accepted','return_received','return_reconciled','released_to_family','identity_hold','identity_hold_cleared');
CREATE TYPE fin.payment_status AS ENUM ('pending','authorized','succeeded','failed','refunded','partially_refunded','exception_approved');
CREATE TYPE fin.payment_method_category AS ENUM ('card','wallet','ach','cash_check','other');
CREATE TYPE inv.movement_type AS ENUM ('receipt','issue_to_kit','issue_to_visit','transfer','adjustment','cycle_count_adjust','disposal','return_to_stock');
CREATE TYPE comms.channel AS ENUM ('sms','email','phone','portal','letter');

-- ---------------------------------------------------------------------
-- REF: jurisdictions and policy (parent objects for multi-state, ARC-2)
-- ---------------------------------------------------------------------
CREATE TABLE ref.jurisdiction (
  jurisdiction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id       uuid REFERENCES ref.jurisdiction(jurisdiction_id),
  level           ref.jurisdiction_level NOT NULL,
  code            text NOT NULL UNIQUE,         -- e.g. 'US','US-MN','US-MN-HENNEPIN','MN-TWINCITIES'
  name            text NOT NULL,
  is_active       boolean NOT NULL DEFAULT true,
  CHECK ((level = 'country') = (parent_id IS NULL))
);
CREATE TABLE ref.service_region (
  service_region_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id   uuid NOT NULL REFERENCES ref.jurisdiction(jurisdiction_id),
  name              text NOT NULL,
  launch_date       date,
  is_active         boolean NOT NULL DEFAULT false
);
CREATE TABLE ref.service_area_zip (            -- SCH-2 service-area validation
  service_region_id uuid NOT NULL REFERENCES ref.service_region(service_region_id),
  zip5              char(5) NOT NULL CHECK (zip5 ~ '^[0-9]{5}$'),
  county            text,
  PRIMARY KEY (service_region_id, zip5)
);
CREATE TABLE ref.policy (                      -- ARC-9 rules as effective-dated configuration
  policy_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id uuid NOT NULL REFERENCES ref.jurisdiction(jurisdiction_id),
  policy_type     text NOT NULL,               -- 'payment_gate','retention','transport_rule','storage_rule','screening_questions',...
  policy_key      text NOT NULL,
  value           jsonb NOT NULL,              -- documented JSON per policy_type in data dictionary
  effective_from  date NOT NULL,
  effective_to    date,
  approved_by     uuid,                        -- FK added below (hr.employee)
  approved_at     timestamptz,
  source_citation text,
  UNIQUE (jurisdiction_id, policy_type, policy_key, effective_from),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);
CREATE TABLE ref.species (                     -- list-driven species (initially Canine, Feline)
  species_code text PRIMARY KEY,
  label        text NOT NULL UNIQUE,
  sort_order   int NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE ref.sex (                         -- list-driven sex (initially Female, Male)
  sex_code     text PRIMARY KEY,
  label        text NOT NULL UNIQUE,
  sort_order   int NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE ref.breed (                       -- breed tables supplied by Anamora; every species has an Unknown row
  breed_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  species_code text NOT NULL REFERENCES ref.species(species_code),
  name         text NOT NULL,
  is_unknown   boolean NOT NULL DEFAULT false,
  size_band    text,                              -- Small, Medium, Large, Extra Large (as supplied)
  adult_weight_min_kg numeric(5,1) CHECK (adult_weight_min_kg > 0),
  adult_weight_max_kg numeric(5,1) CHECK (adult_weight_max_kg >= adult_weight_min_kg),
  source_note  text,                              -- where the row came from
  is_active    boolean NOT NULL DEFAULT true,
  UNIQUE (species_code, name)
);
CREATE TABLE ref.appointment_type (            -- stored list of services (Euthanasia, Aftercare Delivery)
  type_code    text PRIMARY KEY,
  label        text NOT NULL UNIQUE,
  default_minutes int CHECK (default_minutes IN (10,15,30,45,60)),
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE ref.tax_code (                    -- PAY-7
  tax_code_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text NOT NULL,               -- 'NONTAX_CREMATION','TAX_URN','NONTAX_VET_SERVICE','TAX_GOODS'
  jurisdiction_id uuid NOT NULL REFERENCES ref.jurisdiction(jurisdiction_id),
  rate_bps        integer NOT NULL CHECK (rate_bps BETWEEN 0 AND 20000),  -- basis points
  is_taxable      boolean NOT NULL,
  effective_from  date NOT NULL,
  effective_to    date,
  description     text,
  UNIQUE (code, jurisdiction_id, effective_from)
);

-- ---------------------------------------------------------------------
-- HR: employees and credentials (integration target INT-A3)
-- ---------------------------------------------------------------------
CREATE TABLE hr.office (                       -- Anamora office and the phone families can call
  office_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL UNIQUE,
  street_address text NOT NULL,
  suite          text,
  city           text NOT NULL,
  state_code     char(2) NOT NULL,
  zip5           char(5) NOT NULL CHECK (zip5 ~ '^[0-9]{5}$'),
  phone_e164     text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  is_active      boolean NOT NULL DEFAULT true
);
CREATE TABLE hr.office_service_area (          -- counties, cities and neighborhoods an office supports
  area_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id  uuid NOT NULL REFERENCES hr.office(office_id),
  kind       text NOT NULL CHECK (kind IN ('county','city','neighborhood')),
  name       text NOT NULL,
  state_code char(2) NOT NULL DEFAULT 'MN',
  UNIQUE (office_id, kind, name, state_code)
);
CREATE TABLE hr.employee (
  employee_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hr_external_id  text UNIQUE,                 -- id in HR system
  idp_subject     text UNIQUE,                 -- SSO subject (SEC-1)
  first_name      text NOT NULL,
  last_name       text NOT NULL,
  email           text NOT NULL UNIQUE,      -- Anamora email
  personal_email  text,
  office_id       uuid REFERENCES hr.office(office_id),
  street_address  text,
  apt_suite       text,
  city            text,
  state_code      char(2),
  zip5            char(5) CHECK (zip5 ~ '^[0-9]{5}$'),
  mobile_e164     text CHECK (mobile_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  is_active       boolean NOT NULL DEFAULT true,
  hired_on        date,
  terminated_on   date
);
CREATE TABLE hr.employee_phone (
  employee_phone_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  phone_e164  text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  label       text NOT NULL CHECK (label IN ('home','mobile','work','other')),
  is_primary  boolean NOT NULL DEFAULT false
);
CREATE TABLE hr.vet_licensure (                -- one row per credential and licensing state
  licensure_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  uuid NOT NULL REFERENCES hr.employee(employee_id),
  credential   text NOT NULL CHECK (credential IN ('DVM','VMD','LVT','RVT','CVT')),
  state_code   char(2) NOT NULL,
  UNIQUE (employee_id, credential, state_code)
);
CREATE TABLE hr.dea_registration (             -- present only for veterinarians who hold a DEA license
  employee_id    uuid PRIMARY KEY REFERENCES hr.employee(employee_id),
  control_number text NOT NULL                 -- production: encrypt at rest (SEC-3)
);
CREATE TABLE hr.employee_role (
  employee_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  role        hr.role_code NOT NULL,
  granted_by  uuid REFERENCES hr.employee(employee_id),
  granted_at  timestamptz NOT NULL DEFAULT now(),
  revoked_at  timestamptz,
  PRIMARY KEY (employee_id, role, granted_at)
);
CREATE TABLE hr.credential (                   -- veterinary license, DEA registration, LVT, training
  credential_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     uuid NOT NULL REFERENCES hr.employee(employee_id),
  credential_type text NOT NULL CHECK (credential_type IN ('vet_license','dea_registration','lvt_license','training','background_check')),
  jurisdiction_id uuid REFERENCES ref.jurisdiction(jurisdiction_id),
  identifier_enc  bytea,                       -- encrypted license / DEA number (SEC-3)
  issued_on       date,
  expires_on      date,
  verified_at     timestamptz
);
CREATE TABLE hr.availability (
  availability_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     uuid NOT NULL REFERENCES hr.employee(employee_id),
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL CHECK (ends_at > starts_at),
  kind            text NOT NULL CHECK (kind IN ('available','scheduled','on_call','vacation','time_off','unavailable'))
);
ALTER TABLE ref.policy ADD CONSTRAINT fk_policy_approver FOREIGN KEY (approved_by) REFERENCES hr.employee(employee_id);

-- ---------------------------------------------------------------------
-- PARTY: clients, patients, clinics, partners
-- ---------------------------------------------------------------------
CREATE TABLE party.client (
  client_id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id  uuid REFERENCES ref.jurisdiction(jurisdiction_id),
  first_name       text NOT NULL,
  last_name        text NOT NULL,
  display_name     text GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
  email            text,
  preferred_channel comms.channel,
  language_code    text NOT NULL DEFAULT 'en',
  accommodations   text,
  sms_consent_at   timestamptz,                -- SEC-11
  email_consent_at timestamptz,
  do_not_survey    boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  anonymized_at    timestamptz                 -- privacy deletion (SEC-9)
);
CREATE TABLE party.address (                      -- at most one home + one service_location per client
  address_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES party.client(client_id),
  purpose     text NOT NULL CHECK (purpose IN ('home','service_location','billing')),
  line1       text NOT NULL,
  line2_apt_suite text,
  city        text NOT NULL,
  state_code  char(2) NOT NULL,
  zip5        char(5) NOT NULL CHECK (zip5 ~ '^[0-9]{5}$'),
  county      text,
  latitude    numeric(9,6),
  longitude   numeric(9,6),
  residence_type text,
  access_obstacles text,                       -- gates, stairs, elevators, parking
  access_code_enc  bytea,                      -- encrypted, purged after case (INT-2)
  pet_location_notes text,
  safety_notes     text
);
CREATE TABLE party.referring_clinic (
  clinic_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  phone_e164   text,
  email        text,
  street_address text,
  suite        text,
  city         text,
  state        char(2) NOT NULL DEFAULT 'MN',
  zip_code     text CHECK (zip_code ~ '^[0-9]{5}$'),
  website      text,
  fax_or_portal text,
  relationship_notes text,
  source_note  text,                              -- origin of the listing (file or source the listing came from)
  is_active    boolean NOT NULL DEFAULT true
);
CREATE INDEX ix_referring_clinic_city ON party.referring_clinic (city, name);
CREATE TABLE party.clinic_contact (
  clinic_contact_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id    uuid NOT NULL REFERENCES party.referring_clinic(clinic_id),
  name         text NOT NULL,
  role_title   text,
  phone_e164   text,
  email        text
);
CREATE TABLE party.patient (
  patient_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES party.client(client_id),
  name         text NOT NULL,
  species_code text NOT NULL REFERENCES ref.species(species_code),
  sex_code     text REFERENCES ref.sex(sex_code),            -- may be unknown on a first call
  is_neutered  boolean,
  birth_date   date,
  age_years_est numeric(4,1),
  weight_kg    numeric(6,2) CHECK (weight_kg > 0),
  weight_source casework.data_source,
  weight_basis text CHECK (weight_basis IN ('actual','estimated')),   -- stored in kg only
  weight_reported_at date,
  coat_description text,                       -- identity description (OP 9.1)
  behavior_history text,
  mobility_notes   text,
  microchip_no     text,
  regular_clinic_id uuid REFERENCES party.referring_clinic(clinic_id),
  primary_veterinarian_id uuid,                -- FK added below (party.veterinarian)
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (birth_date IS NULL OR age_years_est IS NULL)
);
CREATE TABLE party.veterinarian (              -- primary and referring veterinarians (selectable list, add-new allowed)
  veterinarian_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id    uuid REFERENCES party.referring_clinic(clinic_id),
  first_name   text NOT NULL,
  last_name    text NOT NULL,
  credentials  text,
  phone_e164   text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email        text,
  notes        text,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, first_name, last_name)
);
CREATE TABLE party.client_phone (              -- many phones per client; one primary
  client_phone_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES party.client(client_id),
  phone_e164   text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  label        party.phone_label NOT NULL,
  is_primary   boolean NOT NULL DEFAULT false,
  UNIQUE (client_id, phone_e164)
);
CREATE UNIQUE INDEX ux_client_phone_primary ON party.client_phone(client_id) WHERE is_primary;
CREATE TABLE party.client_comm_pref (          -- email topics and SMS topics (SMS goes to the primary phone only; both channels carry the same four topics)
  client_id    uuid NOT NULL REFERENCES party.client(client_id),
  channel      text NOT NULL CHECK (channel IN ('email','sms')),
  topic        text NOT NULL CHECK (topic IN ('appointment_notifications','appointment_reminders','post_visit_surveys','anamora_info')),
  opted_in     boolean NOT NULL DEFAULT false,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, channel, topic)
);
CREATE TABLE party.authorized_representative ( -- optional; a client may have several
  representative_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES party.client(client_id),
  first_name   text NOT NULL,
  last_name    text NOT NULL,
  email        text,
  role         text NOT NULL CHECK (role IN ('co_owner','representative')),
  sms_ok       boolean NOT NULL DEFAULT false,   -- willing to receive SMS on primary phone
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE party.authorized_representative_phone (
  representative_phone_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  representative_id uuid NOT NULL REFERENCES party.authorized_representative(representative_id),
  phone_e164   text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  label        party.phone_label NOT NULL,
  is_primary   boolean NOT NULL DEFAULT false,
  UNIQUE (representative_id, phone_e164)
);
CREATE UNIQUE INDEX ux_rep_phone_primary ON party.authorized_representative_phone(representative_id) WHERE is_primary;
CREATE TABLE party.patient_breed (             -- one primary breed, optional second breed for mixes
  patient_id   uuid NOT NULL REFERENCES party.patient(patient_id),
  breed_id     uuid NOT NULL REFERENCES ref.breed(breed_id),
  is_primary   boolean NOT NULL DEFAULT true,
  PRIMARY KEY (patient_id, breed_id)
);
CREATE UNIQUE INDEX ux_patient_breed_primary ON party.patient_breed(patient_id) WHERE is_primary;
CREATE TABLE party.crematory_partner (
  crematory_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  license_ref  text,
  contact_email text,
  contact_phone text,
  integration_mode text NOT NULL DEFAULT 'email' CHECK (integration_mode IN ('api','portal','email')),
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE party.supplier (
  supplier_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  dea_registered boolean NOT NULL DEFAULT false,
  contact_email text,
  contact_phone text,
  accounting_vendor_id text,                   -- QuickBooks vendor id
  lead_time_days integer CHECK (lead_time_days >= 0)
);

-- ---------------------------------------------------------------------
-- CASEWORK: case file, intake data, states, tasks
-- ---------------------------------------------------------------------
CREATE TABLE casework.case_file (
  case_id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number    text NOT NULL UNIQUE,         -- human-readable, system generated
  jurisdiction_id uuid NOT NULL REFERENCES ref.jurisdiction(jurisdiction_id),
  client_id      uuid REFERENCES party.client(client_id),
  patient_id     uuid REFERENCES party.patient(patient_id),
  service_address_id uuid REFERENCES party.address(address_id),
  referring_clinic_id uuid REFERENCES party.referring_clinic(clinic_id),
  inquiry_source text,
  contact_channel comms.channel,
  state          casework.intake_state NOT NULL DEFAULT 'new_inquiry',
  owner_id       uuid NOT NULL REFERENCES hr.employee(employee_id),
  next_action    text,
  next_action_due timestamptz,
  urgency_start  timestamptz,                  -- urgency window start (date + time)
  urgency_end    timestamptz,                  -- urgency window end
  service_requested text,
  referring_veterinarian_id uuid,              -- FK added below (party.veterinarian)
  preferred_service_team_id uuid,              -- FK added below (sched.service_team)
  authorizer_name text,                        -- person authorized to consent
  authorizer_relationship text,
  flag_clinical_ok boolean NOT NULL DEFAULT false,
  flag_safety_ok   boolean NOT NULL DEFAULT false,
  flag_records_ok  boolean NOT NULL DEFAULT false,
  flag_consent_pathway_ok boolean NOT NULL DEFAULT false,
  flag_payment_ok  boolean NOT NULL DEFAULT false,
  flag_aftercare_ok boolean NOT NULL DEFAULT false,
  flag_operations_ok boolean NOT NULL DEFAULT false,
  ready_for_service_by uuid REFERENCES hr.employee(employee_id),
  ready_for_service_at timestamptz,
  last_family_contact_at timestamptz,
  closed_reason  text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (urgency_end IS NULL OR urgency_start IS NULL OR urgency_end > urgency_start),
  CHECK (state <> 'ready_for_service' OR (ready_for_service_by IS NOT NULL AND ready_for_service_at IS NOT NULL
         AND flag_clinical_ok AND flag_safety_ok AND flag_payment_ok AND flag_aftercare_ok AND flag_operations_ok AND flag_consent_pathway_ok))
);
CREATE INDEX ix_case_state ON casework.case_file(state, next_action_due);
CREATE INDEX ix_case_client ON casework.case_file(client_id);
CREATE TABLE casework.case_state_history (       -- ARC-10 event-sourced status
  history_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  from_state   casework.intake_state,
  to_state     casework.intake_state NOT NULL,
  changed_by   uuid REFERENCES hr.employee(employee_id),
  changed_at   timestamptz NOT NULL DEFAULT now(),
  reason       text
);
CREATE TABLE casework.intake_data_point (        -- INT-5: the 81 required + 19 enhanced points
  data_point_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  point_code   text NOT NULL,                    -- e.g. 'PET.WEIGHT','SVC.ACCESS.PARKING'
  category     text NOT NULL,
  value_text   text,
  status       casework.data_status NOT NULL DEFAULT 'unknown',
  source       casework.data_source NOT NULL,
  reported_on  date NOT NULL DEFAULT current_date,
  owner_id     uuid REFERENCES hr.employee(employee_id),
  blocks_progress boolean NOT NULL DEFAULT false,
  UNIQUE (case_id, point_code)
);
CREATE TABLE casework.case_task (
  task_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  title        text NOT NULL,
  owner_id     uuid NOT NULL REFERENCES hr.employee(employee_id),
  due_at       timestamptz NOT NULL,
  status       casework.task_status NOT NULL DEFAULT 'open',
  blocks_ready_for_service boolean NOT NULL DEFAULT false,
  completed_at timestamptz
);
CREATE TABLE casework.contact_log (
  contact_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  channel      comms.channel NOT NULL,
  direction    text NOT NULL CHECK (direction IN ('inbound','outbound')),
  attempted_at timestamptz NOT NULL DEFAULT now(),
  connected    boolean NOT NULL,
  summary      text,
  employee_id  uuid REFERENCES hr.employee(employee_id)
);
CREATE TABLE casework.safety_review (            -- bite/rabies/infectious/court order (INT-8)
  review_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  review_type  text NOT NULL CHECK (review_type IN ('behavior_bite','rabies_exposure','infectious_disease','court_order','household_safety','other')),
  reported_facts text NOT NULL,
  reviewer_id  uuid REFERENCES hr.employee(employee_id),
  disposition  text,
  conditions   text,
  due_at       timestamptz,
  decided_at   timestamptz
);
CREATE TABLE casework.vet_review (               -- clinical question to veterinarian (IN state 7)
  vet_review_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  question     text NOT NULL,
  urgency      text,
  reviewer_id  uuid REFERENCES hr.employee(employee_id),
  disposition  text,
  decided_at   timestamptz
);
CREATE TABLE casework.records_request (          -- INT-4
  request_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  clinic_id    uuid NOT NULL REFERENCES party.referring_clinic(clinic_id),
  authorization_obtained_at timestamptz,
  requested_at timestamptz,
  received_at  timestamptz,
  followup_owner_id uuid REFERENCES hr.employee(employee_id),
  summary      text
);
CREATE TABLE casework.rfs_checklist (            -- Ready-for-Service 12 items (INT-10)
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  item_no      smallint NOT NULL CHECK (item_no BETWEEN 1 AND 12),
  satisfied    boolean NOT NULL DEFAULT false,
  verified_by  uuid REFERENCES hr.employee(employee_id),
  verified_at  timestamptz,
  note         text,
  PRIMARY KEY (case_id, item_no)
);

-- ---------------------------------------------------------------------
-- SCHED: vehicles, teams, appointments, routes
-- ---------------------------------------------------------------------
CREATE TABLE sched.vehicle (
  vehicle_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_code    text NOT NULL UNIQUE,
  plate_enc    bytea,
  has_locked_cs_storage boolean NOT NULL DEFAULT false,
  has_temp_logger boolean NOT NULL DEFAULT false,
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE sched.service_team (              -- named Anamora service teams (clients may prefer one)
  service_team_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL UNIQUE,
  color_hex    text CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  is_active    boolean NOT NULL DEFAULT true,
  office_id    uuid REFERENCES hr.office(office_id),
  guide_id     uuid REFERENCES hr.employee(employee_id),
  veterinarian_id uuid REFERENCES hr.employee(employee_id),
  CHECK (guide_id <> veterinarian_id),
  UNIQUE (guide_id, veterinarian_id)
);
CREATE TABLE sched.service_team_area (         -- geographic service areas a field team covers
  service_team_id uuid NOT NULL REFERENCES sched.service_team(service_team_id),
  area_id         uuid NOT NULL REFERENCES hr.office_service_area(area_id),
  PRIMARY KEY (service_team_id, area_id)
);
CREATE TABLE sched.shift (                     -- working hours Operations draws for each role
  shift_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id    uuid NOT NULL REFERENCES hr.office(office_id),
  shift_role   text NOT NULL CHECK (shift_role IN ('field_team','care_coordinator','operations','aftercare')),
  start_time   time NOT NULL,
  end_time     time NOT NULL CHECK (end_time > start_time),  -- 24:00 means midnight at the end of the day
  is_on_call   boolean NOT NULL DEFAULT false CHECK (NOT is_on_call OR shift_role IN ('field_team','aftercare')),
  is_active    boolean NOT NULL DEFAULT true
);
CREATE TABLE sched.shift_date (                -- the dates each shift applies to
  shift_id     uuid NOT NULL REFERENCES sched.shift(shift_id),
  service_date date NOT NULL,
  PRIMARY KEY (shift_id, service_date)
);
CREATE TABLE sched.shift_assignment (          -- one field team or one staff member on a shift on one date
  assignment_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id        uuid NOT NULL REFERENCES sched.shift(shift_id),
  service_date    date NOT NULL,
  service_team_id uuid REFERENCES sched.service_team(service_team_id),
  employee_id     uuid REFERENCES hr.employee(employee_id),
  CHECK (num_nonnulls(service_team_id, employee_id) = 1),
  UNIQUE NULLS NOT DISTINCT (shift_id, service_date, service_team_id, employee_id)
);
CREATE TABLE sched.team (
  team_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_date date NOT NULL,
  guide_id     uuid NOT NULL REFERENCES hr.employee(employee_id),
  veterinarian_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  vehicle_id   uuid REFERENCES sched.vehicle(vehicle_id),
  service_team_id uuid REFERENCES sched.service_team(service_team_id),
  CHECK (guide_id <> veterinarian_id)          -- a person may be on several field teams; booking checks prevent overlap
);
CREATE TABLE sched.appointment (
  appointment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  team_id      uuid REFERENCES sched.team(team_id),
  window_start timestamptz NOT NULL,
  window_end   timestamptz NOT NULL CHECK (window_end > window_start),
  service_team_id uuid REFERENCES sched.service_team(service_team_id),
  patient_id   uuid REFERENCES party.patient(patient_id),
  appointment_type text REFERENCES ref.appointment_type(type_code),
  duration_minutes int CHECK (duration_minutes IN (10,15,30,45,60)),
  travel_minutes int NOT NULL DEFAULT 30 CHECK (travel_minutes BETWEEN 0 AND 240),   -- drive to the client before arrival
  employee_id  uuid REFERENCES hr.employee(employee_id),   -- Aftercare Coordinator visits; field visits use the team
  status       sched.appointment_status NOT NULL DEFAULT 'offered',
  hold_expires_at timestamptz,
  conditions   text,
  is_emergency boolean NOT NULL DEFAULT false,   -- emergency visits may fall outside shifts
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (service_team_id IS NULL OR employee_id IS NULL)
);
CREATE INDEX ix_appt_window ON sched.appointment(window_start);
CREATE TABLE sched.route (
  route_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id      uuid NOT NULL REFERENCES sched.team(team_id),
  route_date   date NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('visit','crematory_transfer','ashes_return')),
  draft_by     uuid REFERENCES hr.employee(employee_id),
  approved_by  uuid REFERENCES hr.employee(employee_id),
  approved_at  timestamptz,
  optimizer_version text
);
CREATE TABLE sched.route_stop (
  route_stop_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id     uuid NOT NULL REFERENCES sched.route(route_id),
  stop_order   smallint NOT NULL CHECK (stop_order > 0),
  appointment_id uuid REFERENCES sched.appointment(appointment_id),
  destination_text text,
  planned_arrival timestamptz,
  actual_arrival  timestamptz,
  actual_departure timestamptz,
  override_reason text,
  UNIQUE (route_id, stop_order)
);

-- ---------------------------------------------------------------------
-- FIN (part 1): quote, invoice, payment  (needed by visit/aftercare)
-- ---------------------------------------------------------------------
CREATE TABLE fin.price_item (
  price_item_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id uuid NOT NULL REFERENCES ref.jurisdiction(jurisdiction_id),
  sku          text NOT NULL,
  description  text NOT NULL,
  is_mandatory boolean NOT NULL DEFAULT false,
  unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
  tax_code     text NOT NULL,
  accounting_item_id text,
  effective_from date NOT NULL,
  effective_to date,
  UNIQUE (jurisdiction_id, sku, effective_from)
);
CREATE TABLE fin.quote (
  quote_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  version      integer NOT NULL DEFAULT 1,
  total_cents  bigint NOT NULL CHECK (total_cents >= 0),
  tax_cents    bigint NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  variability_notes text,
  mandatory_fees_included boolean NOT NULL DEFAULT true,   -- INT-11
  quoted_by    uuid NOT NULL REFERENCES hr.employee(employee_id),
  quoted_at    timestamptz NOT NULL DEFAULT now(),
  accepted_at  timestamptz,
  accepted_by_name text,
  UNIQUE (case_id, version)
);
CREATE TABLE fin.quote_line (
  quote_line_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id     uuid NOT NULL REFERENCES fin.quote(quote_id),
  price_item_id uuid NOT NULL REFERENCES fin.price_item(price_item_id),
  quantity     integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
  tax_code     text NOT NULL,
  tax_cents    bigint NOT NULL DEFAULT 0,
  is_optional  boolean NOT NULL DEFAULT false,
  bundle_group text                              -- bundle taxed as a whole (PAY-7)
);
CREATE TABLE fin.invoice (
  invoice_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  quote_id     uuid REFERENCES fin.quote(quote_id),
  invoice_number text NOT NULL UNIQUE,
  issued_at    timestamptz NOT NULL DEFAULT now(),
  subtotal_cents bigint NOT NULL CHECK (subtotal_cents >= 0),
  tax_cents    bigint NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  adjustments_cents bigint NOT NULL DEFAULT 0,
  amount_due_cents bigint NOT NULL CHECK (amount_due_cents >= 0),
  accounting_sync_id text                         -- QuickBooks id
);
CREATE TABLE fin.invoice_line (
  invoice_line_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id   uuid NOT NULL REFERENCES fin.invoice(invoice_id),
  price_item_id uuid REFERENCES fin.price_item(price_item_id),
  description  text NOT NULL,
  quantity     integer NOT NULL CHECK (quantity > 0),
  unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
  tax_code     text NOT NULL,
  tax_cents    bigint NOT NULL DEFAULT 0
);
CREATE TABLE fin.payment (
  payment_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id   uuid NOT NULL REFERENCES fin.invoice(invoice_id),
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  status       fin.payment_status NOT NULL DEFAULT 'pending',
  method_category fin.payment_method_category,
  stripe_payment_intent_id text UNIQUE,            -- token only; no PAN/CVV (PAY-1, SEC-5)
  stripe_charge_id text,
  collected_by uuid REFERENCES hr.employee(employee_id),
  collected_on_device uuid,                        -- FK added in platform
  paid_at      timestamptz,
  idempotency_key text NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE fin.refund (
  refund_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id   uuid NOT NULL REFERENCES fin.payment(payment_id),
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  reason       text NOT NULL,
  approved_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  stripe_refund_id text UNIQUE,
  refunded_at  timestamptz,
  accounting_sync_id text
);
CREATE TABLE fin.payment_exception (               -- PAY-4
  exception_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  kind         text NOT NULL CHECK (kind IN ('pay_on_arrival','balance_due','financial_assistance','waived','angel_fund')),
  amount_cents bigint,
  approved_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  approver_authority text NOT NULL,
  reason       text NOT NULL,
  approved_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE fin.accounting_sync (                 -- INT-A1 outbound/inbound log with idempotency
  sync_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type  text NOT NULL,
  entity_id    uuid NOT NULL,
  external_id  text,
  status       text NOT NULL CHECK (status IN ('pending','synced','error','dead_letter')),
  attempts     integer NOT NULL DEFAULT 0,
  last_error   text,
  last_attempt_at timestamptz,
  UNIQUE (entity_type, entity_id)
);

-- ---------------------------------------------------------------------
-- PLATFORM (part 1): devices (hardware abstraction, ARC-3)
-- ---------------------------------------------------------------------
CREATE TABLE platform.device (
  device_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  uuid REFERENCES hr.employee(employee_id),
  device_class text NOT NULL CHECK (device_class IN ('ios_phone','android_phone','tablet','desktop_browser','label_printer','payment_reader','temp_logger')),
  capabilities text[] NOT NULL DEFAULT '{}',       -- camera, barcode, signature, gps, print, nfc_pay
  os_version   text,
  app_version  text,
  registered_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  wiped_at     timestamptz
);
ALTER TABLE fin.payment ADD CONSTRAINT fk_payment_device FOREIGN KEY (collected_on_device) REFERENCES platform.device(device_id);

-- ---------------------------------------------------------------------
-- VISIT: visit, consent, medical record
-- ---------------------------------------------------------------------
CREATE TABLE visit.visit (
  visit_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL UNIQUE REFERENCES casework.case_file(case_id),
  appointment_id uuid NOT NULL REFERENCES sched.appointment(appointment_id),
  team_id      uuid NOT NULL REFERENCES sched.team(team_id),
  status       visit.visit_status NOT NULL DEFAULT 'planned',
  arrived_at   timestamptz,
  arrival_lat  numeric(9,6),
  arrival_lon  numeric(9,6),
  departed_at  timestamptz,
  family_participants text,
  special_items_with_pet text,                       -- OP 9.2
  captured_offline boolean NOT NULL DEFAULT false,
  synced_at    timestamptz
);
CREATE TABLE visit.consent_record (                  -- VIS-3
  consent_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id     uuid NOT NULL REFERENCES visit.visit(visit_id),
  consent_type text NOT NULL CHECK (consent_type IN ('euthanasia','aftercare_authorization','photo_memorial','other')),
  template_version text NOT NULL,
  signer_name  text NOT NULL,
  signer_relationship text,
  signer_authority_confirmed boolean NOT NULL,
  signature_image_ref text NOT NULL,                 -- object-store key
  signed_at    timestamptz NOT NULL,
  device_id    uuid REFERENCES platform.device(device_id),
  witnessed_by uuid REFERENCES hr.employee(employee_id)
);
CREATE TABLE visit.medical_record (                  -- Minn. R. 9100.0800 subp. 4 (VIS-4)
  medical_record_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id     uuid NOT NULL UNIQUE REFERENCES visit.visit(visit_id),
  patient_id   uuid NOT NULL REFERENCES party.patient(patient_id),
  veterinarian_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  history_brief text,
  exam_findings text,
  tentative_diagnosis text,
  treatment_plan text,
  indication_for_euthanasia text,
  sedation_summary text,
  euthanasia_route text,
  complications text,
  time_of_death timestamptz,
  death_confirmation_method text,
  signed_at    timestamptz,                          -- locked after signing (VIS-11)
  retention_until date                               -- >= last visit + 3 years (VIS-13)
);
CREATE TABLE visit.medical_record_addendum (
  addendum_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id uuid NOT NULL REFERENCES visit.medical_record(medical_record_id),
  author_id    uuid NOT NULL REFERENCES hr.employee(employee_id),
  body         text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE visit.medication_administration (       -- medication, amount, frequency (9100.0800 A(9)); links to CS entry
  administration_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id uuid NOT NULL REFERENCES visit.medical_record(medical_record_id),
  drug_name    text NOT NULL,
  dose_amount  numeric(8,3) NOT NULL CHECK (dose_amount > 0),
  dose_unit    text NOT NULL,
  route        text NOT NULL,
  administered_at timestamptz NOT NULL,
  administered_by uuid NOT NULL REFERENCES hr.employee(employee_id),
  cs_use_id    uuid                                  -- FK added after cs tables
);
CREATE TABLE visit.escalation (                      -- VIS-9
  escalation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id     uuid NOT NULL REFERENCES visit.visit(visit_id),
  category     text NOT NULL CHECK (category IN ('clinical','behavioral_safety','legal_consent','controlled_substance_equipment')),
  raised_by    uuid NOT NULL REFERENCES hr.employee(employee_id),
  medical_director_id uuid REFERENCES hr.employee(employee_id),
  raised_at    timestamptz NOT NULL DEFAULT now(),
  guidance     text,
  resolved_at  timestamptz
);
CREATE TABLE visit.incident_report (                 -- VIS-10
  incident_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id     uuid REFERENCES visit.visit(visit_id),
  case_id      uuid REFERENCES casework.case_file(case_id),
  category     text NOT NULL,
  description  text NOT NULL,
  reported_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  occurred_at  timestamptz NOT NULL,
  escalated_to text,
  closed_at    timestamptz
);
CREATE TABLE visit.guide_note (
  guide_note_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id     uuid NOT NULL REFERENCES visit.visit(visit_id),
  author_id    uuid NOT NULL REFERENCES hr.employee(employee_id),
  memorial_activities text,                          -- paw print, fur clip
  family_notes text,
  pauses_completed smallint CHECK (pauses_completed BETWEEN 0 AND 4),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE visit.records_release (                 -- VIS-12 owner release within two weeks
  release_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id uuid NOT NULL REFERENCES visit.medical_record(medical_record_id),
  requested_by_name text NOT NULL,
  requested_at timestamptz NOT NULL,
  due_at       timestamptz,                          -- set by trigger: requested_at + 14 days
  released_at  timestamptz
);

-- ---------------------------------------------------------------------
-- CS: controlled substances and temperature (DEA 21 CFR 1304; OP 5-6)
-- ---------------------------------------------------------------------
CREATE TABLE cs.drug_product (
  drug_product_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  active_ingredient text NOT NULL,
  schedule     cs.schedule_class NOT NULL,           -- pentobarbital: II (MN Rules 6800.4220)
  concentration text NOT NULL,
  unit         text NOT NULL DEFAULT 'mL',
  ndc          text,
  storage_min_c numeric(4,1),
  storage_max_c numeric(4,1),
  protect_from_light boolean NOT NULL DEFAULT true
);
CREATE TABLE cs.container (
  container_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_product_id uuid NOT NULL REFERENCES cs.drug_product(drug_product_id),
  container_code text NOT NULL UNIQUE,               -- printed identifier
  lot_number   text NOT NULL,
  expiry_date  date NOT NULL,
  initial_volume numeric(9,3) NOT NULL CHECK (initial_volume > 0),
  current_balance numeric(9,3) NOT NULL CHECK (current_balance >= 0),
  status       cs.container_status NOT NULL DEFAULT 'in_storage',
  supplier_id  uuid REFERENCES party.supplier(supplier_id),
  supplier_invoice_ref text,
  dea_form_222_ref text,                             -- Schedule II acquisition
  received_at  timestamptz NOT NULL,
  received_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  registrant_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  current_holder_id uuid REFERENCES hr.employee(employee_id),
  CHECK (current_balance <= initial_volume)
);
CREATE TABLE cs.field_transfer (                     -- OP 5.2 start of day
  transfer_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  business_date date NOT NULL,
  veterinarian_id uuid NOT NULL REFERENCES hr.employee(employee_id),
  prepared_by  uuid REFERENCES hr.employee(employee_id),
  starting_balance numeric(9,3) NOT NULL CHECK (starting_balance >= 0),
  accepted_at  timestamptz NOT NULL,
  attestation_hash text NOT NULL,                    -- sha256 of signed payload
  vehicle_id   uuid REFERENCES sched.vehicle(vehicle_id),
  returned_at  timestamptz,
  returned_balance numeric(9,3) CHECK (returned_balance >= 0),
  UNIQUE (container_id, business_date)
);
CREATE TABLE cs.use_entry (                          -- append-only (CS-4, CS-5)
  use_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id  uuid NOT NULL REFERENCES cs.field_transfer(transfer_id),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  visit_id     uuid REFERENCES visit.visit(visit_id),
  patient_id   uuid REFERENCES party.patient(patient_id),
  use_type     cs.use_type NOT NULL,
  volume       numeric(9,3) NOT NULL CHECK (volume > 0),
  route        text,
  indication   text,
  balance_after numeric(9,3) NOT NULL CHECK (balance_after >= 0),
  recorded_at  timestamptz NOT NULL,
  recorded_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  witness_id   uuid REFERENCES hr.employee(employee_id),
  device_id    uuid REFERENCES platform.device(device_id),
  CHECK (use_type = 'administration' OR witness_id IS NOT NULL OR use_type IN ('breakage','spillage')),
  CHECK (witness_id IS NULL OR witness_id <> recorded_by)
);
CREATE INDEX ix_use_container ON cs.use_entry(container_id, recorded_at);
ALTER TABLE visit.medication_administration ADD CONSTRAINT fk_med_cs FOREIGN KEY (cs_use_id) REFERENCES cs.use_entry(use_id);
CREATE TABLE cs.reconciliation (                     -- CS-6
  reconciliation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id  uuid NOT NULL UNIQUE REFERENCES cs.field_transfer(transfer_id),
  expected_balance numeric(9,3) NOT NULL,
  physical_balance numeric(9,3) NOT NULL,
  variance     numeric(9,3) GENERATED ALWAYS AS (physical_balance - expected_balance) STORED,
  measurement_method text NOT NULL,
  reconciled_by uuid NOT NULL REFERENCES hr.employee(employee_id),
  reconciled_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cs.discrepancy (
  discrepancy_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reconciliation_id uuid REFERENCES cs.reconciliation(reconciliation_id),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  opened_at    timestamptz NOT NULL DEFAULT now(),
  facts        text NOT NULL,
  escalated_to uuid[] ,                              -- registrant, medical director, ops leader
  resolution   text,
  resolved_by  uuid REFERENCES hr.employee(employee_id),
  resolved_at  timestamptz
);
CREATE TABLE cs.loss_report (                        -- DEA Form 106 data (CS-7)
  loss_report_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  discovered_at timestamptz NOT NULL,
  loss_type    text NOT NULL CHECK (loss_type IN ('theft','significant_loss','in_transit','other')),
  quantity_lost numeric(9,3) NOT NULL,
  circumstances text NOT NULL,
  police_report_ref text,
  dea_notified_at timestamptz,
  dea_form_106_ref text,
  board_of_pharmacy_notified_at timestamptz,
  filed_by     uuid REFERENCES hr.employee(employee_id)
);
CREATE TABLE cs.destruction (                        -- DEA Form 41 data (CS-8)
  destruction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  quantity     numeric(9,3) NOT NULL CHECK (quantity >= 0),
  method       text NOT NULL,
  destroyed_at timestamptz NOT NULL,
  performed_by uuid NOT NULL REFERENCES hr.employee(employee_id),
  witness_id   uuid NOT NULL REFERENCES hr.employee(employee_id),
  dea_form_41_ref text,
  CHECK (performed_by <> witness_id)
);
CREATE TABLE cs.inventory_count (                    -- CS-9 biennial / periodic
  count_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  count_type   text NOT NULL CHECK (count_type IN ('initial','biennial','monthly','spot')),
  counted_at   timestamptz NOT NULL,
  counted_by   uuid NOT NULL REFERENCES hr.employee(employee_id),
  witness_id   uuid REFERENCES hr.employee(employee_id),
  open_or_close_of_business text CHECK (open_or_close_of_business IN ('open','close'))
);
CREATE TABLE cs.inventory_count_line (
  count_id     uuid NOT NULL REFERENCES cs.inventory_count(count_id),
  container_id uuid NOT NULL REFERENCES cs.container(container_id),
  counted_quantity numeric(9,3) NOT NULL,
  book_quantity numeric(9,3) NOT NULL,
  PRIMARY KEY (count_id, container_id)
);
CREATE TABLE cs.storage_area (
  storage_area_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind         text NOT NULL CHECK (kind IN ('facility_cs_safe','facility_cooler','vehicle_lockbox','remains_cooler','facility_room')),
  vehicle_id   uuid REFERENCES sched.vehicle(vehicle_id),
  name         text NOT NULL,
  approved_min_c numeric(4,1),
  approved_max_c numeric(4,1),
  approved_by  uuid REFERENCES hr.employee(employee_id)
);
CREATE TABLE cs.temperature_reading (                -- CS-12
  reading_id   bigserial PRIMARY KEY,
  storage_area_id uuid NOT NULL REFERENCES cs.storage_area(storage_area_id),
  device_id    uuid REFERENCES platform.device(device_id),
  read_at      timestamptz NOT NULL,
  temp_c       numeric(5,2) NOT NULL,
  humidity_pct numeric(5,2)
);
CREATE INDEX ix_temp_area ON cs.temperature_reading(storage_area_id, read_at);
CREATE TABLE cs.temperature_excursion (
  excursion_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_area_id uuid NOT NULL REFERENCES cs.storage_area(storage_area_id),
  started_at   timestamptz NOT NULL,
  ended_at     timestamptz,
  peak_temp_c  numeric(5,2),
  cause        text,
  affected_container_ids uuid[],
  disposition  text CHECK (disposition IN ('returned_to_use','replaced','quarantined','destroyed')),
  approved_by  uuid REFERENCES hr.employee(employee_id),
  approved_at  timestamptz
);

-- ---------------------------------------------------------------------
-- CUSTODY: tags, events, crematory transfers, aftercare
-- ---------------------------------------------------------------------
CREATE TABLE custody.custody_tag (
  tag_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_code     text NOT NULL UNIQUE,                  -- printed + QR value
  business_date date NOT NULL,
  case_id      uuid UNIQUE REFERENCES casework.case_file(case_id),
  patient_id   uuid REFERENCES party.patient(patient_id),
  printed_by   uuid NOT NULL REFERENCES hr.employee(employee_id),
  printed_at   timestamptz NOT NULL DEFAULT now(),
  cremation_type text,                                -- private, communal, no-return
  special_instructions text,
  voided_at    timestamptz
);
CREATE TABLE custody.storage_location (
  location_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('vehicle_compartment','facility_cooler','facility_shelf','crematory','family_home','other')),
  storage_area_id uuid REFERENCES cs.storage_area(storage_area_id),
  vehicle_id   uuid REFERENCES sched.vehicle(vehicle_id)
);
CREATE TABLE custody.custody_event (                  -- append-only (COC-3)
  event_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_id       uuid NOT NULL REFERENCES custody.custody_tag(tag_id),
  event_type   custody.custody_event_type NOT NULL,
  actor_id     uuid NOT NULL REFERENCES hr.employee(employee_id),
  verifier_id  uuid REFERENCES hr.employee(employee_id),   -- COC-4
  occurred_at  timestamptz NOT NULL,
  from_location_id uuid REFERENCES custody.storage_location(location_id),
  to_location_id uuid REFERENCES custody.storage_location(location_id),
  latitude     numeric(9,6),
  longitude    numeric(9,6),
  method       text NOT NULL CHECK (method IN ('scan','manual','system')),
  device_id    uuid REFERENCES platform.device(device_id),
  note         text,
  CHECK (verifier_id IS NULL OR verifier_id <> actor_id)
);
CREATE INDEX ix_custody_tag ON custody.custody_event(tag_id, occurred_at);
CREATE TABLE custody.crematory_transfer (
  transfer_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crematory_id uuid NOT NULL REFERENCES party.crematory_partner(crematory_id),
  route_id     uuid REFERENCES sched.route(route_id),
  handed_off_at timestamptz NOT NULL,
  handed_off_by uuid NOT NULL REFERENCES hr.employee(employee_id),
  receipt_reference text,
  package_condition text
);
CREATE TABLE custody.crematory_transfer_item (
  transfer_id  uuid NOT NULL REFERENCES custody.crematory_transfer(transfer_id),
  tag_id       uuid NOT NULL REFERENCES custody.custody_tag(tag_id),
  accepted_at  timestamptz,
  disposition_completed_at timestamptz,
  crematory_record_ref text,
  PRIMARY KEY (transfer_id, tag_id)
);
CREATE TABLE custody.aftercare_case (
  aftercare_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL UNIQUE REFERENCES casework.case_file(case_id),
  state        custody.aftercare_state NOT NULL DEFAULT 'handoff_pending',
  disposition_plan text NOT NULL CHECK (disposition_plan IN ('private_return','communal_no_return','other_authorized')),
  owner_id     uuid REFERENCES hr.employee(employee_id),
  handoff_accepted_by uuid REFERENCES hr.employee(employee_id),
  handoff_accepted_at timestamptz,
  hold         custody.hold_type,
  hold_reason  text,
  completed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE custody.aftercare_state_history (
  history_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aftercare_id uuid NOT NULL REFERENCES custody.aftercare_case(aftercare_id),
  from_state   custody.aftercare_state,
  to_state     custody.aftercare_state NOT NULL,
  changed_by   uuid REFERENCES hr.employee(employee_id),
  changed_at   timestamptz NOT NULL DEFAULT now(),
  reason       text
);
CREATE TABLE custody.aftercare_gate (               -- AFT-2 six gates with evidence
  aftercare_id uuid NOT NULL REFERENCES custody.aftercare_case(aftercare_id),
  gate_no      smallint NOT NULL CHECK (gate_no BETWEEN 1 AND 6),
  passed_at    timestamptz,
  passed_by    uuid REFERENCES hr.employee(employee_id),
  conditional  boolean NOT NULL DEFAULT false,
  evidence_ref text,
  PRIMARY KEY (aftercare_id, gate_no)
);
CREATE TABLE custody.memorial_item (
  memorial_item_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aftercare_id uuid NOT NULL REFERENCES custody.aftercare_case(aftercare_id),
  item_type    text NOT NULL CHECK (item_type IN ('urn','paw_print','fur_clip','engraved_plaque','keepsake','container','other')),
  inventory_item_id uuid,                              -- FK to inv.item added later
  state        text NOT NULL DEFAULT 'planned' CHECK (state IN ('planned','in_process','received','qc_passed','rework','packaged','released')),
  engraving_text text,
  price_item_id uuid REFERENCES fin.price_item(price_item_id),
  qc_by        uuid REFERENCES hr.employee(employee_id),
  qc_at        timestamptz
);
CREATE TABLE custody.return_appointment (
  return_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aftercare_id uuid NOT NULL REFERENCES custody.aftercare_case(aftercare_id),
  method       text NOT NULL CHECK (method IN ('home_delivery','pickup','mail','clinic_delivery')),
  window_start timestamptz,
  window_end   timestamptz,
  assigned_to  uuid REFERENCES hr.employee(employee_id),
  route_stop_id uuid REFERENCES sched.route_stop(route_stop_id),
  status       text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','missed','rescheduled','cancelled'))
);
CREATE TABLE custody.release_record (               -- AFT-6
  release_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id    uuid NOT NULL UNIQUE REFERENCES custody.return_appointment(return_id),
  recipient_name text NOT NULL,
  recipient_identity_verified boolean NOT NULL,
  signature_image_ref text,
  released_at  timestamptz NOT NULL,
  released_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  tag_match_verified boolean NOT NULL
);
CREATE TABLE custody.clinic_notification (            -- AFT-8
  notification_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL REFERENCES casework.case_file(case_id),
  clinic_id    uuid NOT NULL REFERENCES party.referring_clinic(clinic_id),
  kind         text NOT NULL CHECK (kind IN ('visit_completed','aftercare_update','closure')),
  sent_at      timestamptz,
  channel      comms.channel
);

-- ---------------------------------------------------------------------
-- INV: inventory and procurement
-- ---------------------------------------------------------------------
CREATE TABLE inv.item (
  item_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku          text NOT NULL UNIQUE,
  name         text NOT NULL,
  category     text NOT NULL CHECK (category IN ('consumable','equipment','memorial','packaging','ppe','controlled_substance','other')),
  unit         text NOT NULL,
  unit_cost_cents bigint CHECK (unit_cost_cents >= 0),
  tracks_lot   boolean NOT NULL DEFAULT false,
  storage_requirement text,
  reorder_point numeric(10,2) CHECK (reorder_point >= 0),
  par_level    numeric(10,2),
  safety_stock numeric(10,2) DEFAULT 0,
  default_supplier_id uuid REFERENCES party.supplier(supplier_id),
  accounting_item_id text,
  drug_product_id uuid REFERENCES cs.drug_product(drug_product_id),
  is_active    boolean NOT NULL DEFAULT true
);
ALTER TABLE custody.memorial_item ADD CONSTRAINT fk_memorial_item FOREIGN KEY (inventory_item_id) REFERENCES inv.item(item_id);
CREATE TABLE inv.stock_location (
  stock_location_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('facility','vehicle','kit')),
  vehicle_id   uuid REFERENCES sched.vehicle(vehicle_id)
);
CREATE TABLE inv.lot (
  lot_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  lot_number   text NOT NULL,
  expiry_date  date,
  quarantined  boolean NOT NULL DEFAULT false,
  UNIQUE (item_id, lot_number)
);
CREATE TABLE inv.stock_balance (
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  stock_location_id uuid NOT NULL REFERENCES inv.stock_location(stock_location_id),
  lot_id       uuid REFERENCES inv.lot(lot_id),
  quantity     numeric(12,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (item_id, stock_location_id, lot_id)
);
CREATE TABLE inv.stock_movement (                    -- ledger; balances derived and reconciled
  movement_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  lot_id       uuid REFERENCES inv.lot(lot_id),
  movement_type inv.movement_type NOT NULL,
  from_location_id uuid REFERENCES inv.stock_location(stock_location_id),
  to_location_id uuid REFERENCES inv.stock_location(stock_location_id),
  quantity     numeric(12,3) NOT NULL CHECK (quantity > 0),
  visit_id     uuid REFERENCES visit.visit(visit_id),
  reference    text,
  moved_by     uuid NOT NULL REFERENCES hr.employee(employee_id),
  moved_at     timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE inv.purchase_order (
  po_id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number    text NOT NULL UNIQUE,
  supplier_id  uuid NOT NULL REFERENCES party.supplier(supplier_id),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','sent','partially_received','received','cancelled')),
  created_by   uuid NOT NULL REFERENCES hr.employee(employee_id),
  approved_by  uuid REFERENCES hr.employee(employee_id),
  ordered_at   timestamptz,
  expected_at  date,
  accounting_sync_id text
);
CREATE TABLE inv.po_line (
  po_line_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id        uuid NOT NULL REFERENCES inv.purchase_order(po_id),
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  quantity_ordered numeric(12,3) NOT NULL CHECK (quantity_ordered > 0),
  quantity_received numeric(12,3) NOT NULL DEFAULT 0,
  unit_cost_cents bigint NOT NULL CHECK (unit_cost_cents >= 0)
);
CREATE TABLE inv.receipt (
  receipt_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_line_id   uuid NOT NULL REFERENCES inv.po_line(po_line_id),
  lot_id       uuid REFERENCES inv.lot(lot_id),
  quantity     numeric(12,3) NOT NULL CHECK (quantity > 0),
  received_by  uuid NOT NULL REFERENCES hr.employee(employee_id),
  received_at  timestamptz NOT NULL DEFAULT now(),
  cs_container_id uuid REFERENCES cs.container(container_id)   -- when the received item is a controlled substance
);
CREATE TABLE inv.cycle_count (                       -- INV-4
  cycle_count_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scheduled_for date NOT NULL,
  stock_location_id uuid REFERENCES inv.stock_location(stock_location_id),
  counted_by   uuid REFERENCES hr.employee(employee_id),
  approved_by  uuid REFERENCES hr.employee(employee_id),
  completed_at timestamptz
);
CREATE TABLE inv.cycle_count_line (
  cycle_count_id uuid NOT NULL REFERENCES inv.cycle_count(cycle_count_id),
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  lot_id       uuid REFERENCES inv.lot(lot_id),
  expected_qty numeric(12,3) NOT NULL,
  counted_qty  numeric(12,3) NOT NULL,
  variance_qty numeric(12,3) GENERATED ALWAYS AS (counted_qty - expected_qty) STORED,
  PRIMARY KEY (cycle_count_id, item_id)
);
CREATE TABLE inv.kit (                               -- INV-5 evening kit build
  kit_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES sched.appointment(appointment_id),
  built_by     uuid REFERENCES hr.employee(employee_id),
  built_at     timestamptz,
  euthabag_size text,
  special_request_items text,
  stock_location_id uuid REFERENCES inv.stock_location(stock_location_id)
);
CREATE TABLE inv.kit_line (
  kit_id       uuid NOT NULL REFERENCES inv.kit(kit_id),
  item_id      uuid NOT NULL REFERENCES inv.item(item_id),
  quantity     numeric(10,2) NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (kit_id, item_id)
);
CREATE TABLE inv.daily_readiness (                   -- OP 4.1 closeout note, INV-9 vehicle checklist
  readiness_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_date date NOT NULL,
  vehicle_id   uuid NOT NULL REFERENCES sched.vehicle(vehicle_id),
  route_ready  boolean NOT NULL,
  kits_ready   boolean NOT NULL,
  vehicle_ready boolean NOT NULL,
  paperwork_ready boolean NOT NULL,
  exceptions   text,
  sanitation_done boolean NOT NULL DEFAULT false,
  submitted_by uuid NOT NULL REFERENCES hr.employee(employee_id),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_date, vehicle_id)
);

-- ---------------------------------------------------------------------
-- COMMS: messages, surveys, complaints
-- ---------------------------------------------------------------------
CREATE TABLE comms.message (
  message_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid REFERENCES casework.case_file(case_id),
  client_id    uuid REFERENCES party.client(client_id),
  clinic_id    uuid REFERENCES party.referring_clinic(clinic_id),
  channel      comms.channel NOT NULL,
  template_code text,
  body_ref     text,                                   -- object-store key, not inline PHI
  provider_message_id text,
  sent_at      timestamptz,
  delivered_at timestamptz,
  status       text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','delivered','failed','opted_out'))
);
CREATE TABLE comms.survey_template (
  template_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  version      integer NOT NULL,
  send_delay_days integer NOT NULL DEFAULT 10 CHECK (send_delay_days >= 0),   -- SUR-1
  is_active    boolean NOT NULL DEFAULT true,
  UNIQUE (name, version)
);
CREATE TABLE comms.survey_question (
  question_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id  uuid NOT NULL REFERENCES comms.survey_template(template_id),
  position     smallint NOT NULL,
  prompt       text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('score_1_5','yes_no','free_text','nps')),
  topic        text,                                   -- scheduling, team_compassion, price_clarity, aftercare, overall
  UNIQUE (template_id, position)
);
CREATE TABLE comms.survey (
  survey_id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid NOT NULL UNIQUE REFERENCES casework.case_file(case_id),    -- one per case (SUR-4)
  template_id  uuid NOT NULL REFERENCES comms.survey_template(template_id),
  token_hash   text NOT NULL UNIQUE,
  scheduled_for timestamptz NOT NULL,
  sent_at      timestamptz,
  reminder_sent_at timestamptz,
  completed_at timestamptz,
  suppressed_reason text,
  team_id      uuid REFERENCES sched.team(team_id),
  clinic_id    uuid REFERENCES party.referring_clinic(clinic_id)
);
CREATE TABLE comms.survey_response (
  survey_id    uuid NOT NULL REFERENCES comms.survey(survey_id),
  question_id  uuid NOT NULL REFERENCES comms.survey_question(question_id),
  score        smallint CHECK (score BETWEEN 0 AND 10),
  answer_text  text,
  PRIMARY KEY (survey_id, question_id)
);
CREATE TABLE comms.complaint (                       -- ADM-1
  complaint_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid REFERENCES casework.case_file(case_id),
  source       text NOT NULL CHECK (source IN ('family','referring_clinic','survey','staff')),
  category     text NOT NULL,
  description  text NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now(),
  owner_id     uuid REFERENCES hr.employee(employee_id),
  survey_id    uuid REFERENCES comms.survey(survey_id),
  resolution   text,
  closed_at    timestamptz,
  hold_surveys boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------
-- PLATFORM (part 2): audit, outbox, privacy, documents, integration logs
-- ---------------------------------------------------------------------
CREATE TABLE platform.audit_log (                    -- SEC-4 tamper-evident hash chain, append-only
  audit_id     bigserial PRIMARY KEY,
  occurred_at  timestamptz NOT NULL DEFAULT now(),
  actor_id     uuid,
  actor_ip     inet,
  action       text NOT NULL,                        -- 'read','create','update','delete','export','login'
  entity_type  text NOT NULL,
  entity_id    text,
  before_data  jsonb,
  after_data   jsonb,
  prev_hash    bytea,
  row_hash     bytea NOT NULL
);
CREATE TABLE platform.outbox_event (                 -- transactional outbox for integrations (ARC-8)
  event_id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type   text NOT NULL,
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempts     integer NOT NULL DEFAULT 0
);
CREATE INDEX ix_outbox_pending ON platform.outbox_event(created_at) WHERE published_at IS NULL;
CREATE TABLE platform.integration_log (
  log_id       bigserial PRIMARY KEY,
  adapter      text NOT NULL,                        -- stripe, quickbooks, hr, messaging, maps, crematory
  direction    text NOT NULL CHECK (direction IN ('inbound','outbound')),
  external_ref text,
  status       text NOT NULL,
  http_status  integer,
  error_code   text,
  request_hash text,
  occurred_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE platform.stripe_webhook_event (         -- idempotent webhook handling (INT-A2)
  stripe_event_id text PRIMARY KEY,
  event_type   text NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE TABLE platform.document (                     -- stored files (signatures, forms, photos)
  document_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      uuid REFERENCES casework.case_file(case_id),
  kind         text NOT NULL,
  storage_key  text NOT NULL UNIQUE,
  sha256       text NOT NULL,
  content_type text NOT NULL,
  created_by   uuid REFERENCES hr.employee(employee_id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  retention_until date
);
CREATE TABLE platform.privacy_request (              -- SEC-9 MCDPA rights
  request_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid REFERENCES party.client(client_id),
  request_type text NOT NULL CHECK (request_type IN ('access','correct','delete','portability','opt_out','appeal')),
  received_at  timestamptz NOT NULL DEFAULT now(),
  due_at       timestamptz,                          -- set by trigger: received_at + 45 days
  responded_at timestamptz,
  outcome      text,
  legal_hold_reason text
);
CREATE TABLE platform.sync_conflict (                -- ARC-5 offline sync conflicts
  conflict_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type  text NOT NULL,
  entity_id    uuid NOT NULL,
  device_id    uuid REFERENCES platform.device(device_id),
  client_payload jsonb NOT NULL,
  server_payload jsonb NOT NULL,
  resolved_by  uuid REFERENCES hr.employee(employee_id),
  resolved_at  timestamptz
);
CREATE TABLE platform.report_snapshot (
  snapshot_id  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_code  text NOT NULL,                        -- RPT-1..RPT-12
  period_start date NOT NULL,
  period_end   date NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  generated_by uuid REFERENCES hr.employee(employee_id),
  payload      jsonb NOT NULL
);

-- Deferred foreign keys (tables created after their referrers)
ALTER TABLE party.patient ADD CONSTRAINT fk_patient_primary_vet FOREIGN KEY (primary_veterinarian_id) REFERENCES party.veterinarian(veterinarian_id);
ALTER TABLE casework.case_file ADD CONSTRAINT fk_case_referring_vet FOREIGN KEY (referring_veterinarian_id) REFERENCES party.veterinarian(veterinarian_id);
ALTER TABLE casework.case_file ADD CONSTRAINT fk_case_pref_team FOREIGN KEY (preferred_service_team_id) REFERENCES sched.service_team(service_team_id);
CREATE UNIQUE INDEX ux_address_client_purpose ON party.address(client_id, purpose);
