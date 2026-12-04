# Einstein ERD and SQL Schema

Validated by loading all scripts into an embedded PostgreSQL engine (pglite) and running 24 behavior tests; all pass. It has not been run on a production PostgreSQL server yet.

## Schema files

| File | Purpose |
|---|---|
| `db/01_schema.sql` | 12 schemas, 101 tables, 214 foreign keys, enums, constraints, indexes |
| `db/02_integrity.sql` | Append-only triggers, audit hash chain, controlled-substance validation, reconciliation lock, signed-record lock, state history, due dates, 7 reporting views |
| `db/04_comments.sql` | Schema and table purpose comments (generated text; owners to refine) |
| `db/03_seed.sql` | Twin Cities jurisdictions and counties, placeholder tax codes (6.875%), policies, pentobarbital product (Schedule II) |

## Schema overview

![Overview](../diagrams/erd_overview.png)

| Schema | Tables | Content |
|---|---|---|
| ref | 5 | Jurisdictions, tax codes, policies, lookups |
| hr | 4 | Employees, roles, credentials, schedules |
| party | 7 | Clients, patients, addresses, referring clinics, partners |
| casework | 9 | Case file, state history, tasks, Ready for Service checklist, reviews |
| sched | 5 | Appointments, routes, kits |
| visit | 9 | Visits, consent, medical record, signatures |
| cs | 13 | Drug products, containers, use entries, reconciliation, discrepancies |
| custody | 12 | Tags, custody events, aftercare cases, holds, partner transfers |
| fin | 9 | Quotes, invoices, payments, refunds, tax lines, accounting sync |
| inv | 13 | Items, lots, stock, orders, vehicles, temperature logs |
| comms | 6 | Messages, surveys, complaints |
| platform | 9 | Audit log, outbox, integration log, devices, privacy requests |

## Integrity rules enforced in the database

- Append-only: controlled-substance use entries, custody events, audit log, case and aftercare state histories reject UPDATE and DELETE.
- Use entries require a signed consent and a balance that reconciles.
- A reconciliation variance locks the container, opens a discrepancy and queues an outbox event.
- Signed medical records are locked against edits.
- Records release requests get a 14-day due date; privacy requests get 45 days.

## Entity-relationship diagrams per schema

### casework

![casework](../diagrams/erd_casework.png)

### party

![party](../diagrams/erd_party.png)

### sched

![sched](../diagrams/erd_sched.png)

### visit

![visit](../diagrams/erd_visit.png)

### cs

![cs](../diagrams/erd_cs.png)

### custody

![custody](../diagrams/erd_custody.png)

### fin

![fin](../diagrams/erd_fin.png)

### inv

![inv](../diagrams/erd_inv.png)

### comms

![comms](../diagrams/erd_comms.png)

### platform

![platform](../diagrams/erd_platform.png)

### hr

![hr](../diagrams/erd_hr.png)

### ref

![ref](../diagrams/erd_ref.png)

## Mermaid source (all tables)

Mermaid source is in `docs/erd.mmd` and renders in any Mermaid viewer.

A full column listing is in `docs/Data-Dictionary.md`.
