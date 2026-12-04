# Einstein High-Level Architecture

Release 1 scope: Anamora in-home pet end-of-life service, Minnesota Twin Cities metro. Excluded by design: telemedicine, boarding, prescriptions and laboratory processing.

## Diagrams

| # | Diagram | File |
|---|---|---|
| 1 | System context | `diagrams/arch_1_context.png` |
| 2 | Logical architecture | `diagrams/arch_2_logical.png` |
| 3 | Object model | `diagrams/arch_3_object_model.png` |
| 4 | Field device and offline sync | `diagrams/arch_4_field_offline.png` |
| 5 | Integration, outbox and webhooks | `diagrams/arch_5_integration.png` |
| 6 | Deployment and security zones | `diagrams/arch_6_deployment.png` |
| 7 | Case lifecycle | `diagrams/arch_7_lifecycle.png` |

![System context](../diagrams/arch_1_context.png)
![Logical](../diagrams/arch_2_logical.png)
![Object model](../diagrams/arch_3_object_model.png)
![Field offline](../diagrams/arch_4_field_offline.png)
![Integration](../diagrams/arch_5_integration.png)
![Deployment](../diagrams/arch_6_deployment.png)
![Lifecycle](../diagrams/arch_7_lifecycle.png)

## Key decisions

| ID | Decision | Reason |
|---|---|---|
| AD-1 | Modular monolith with one database schema per module and an event outbox | Small team, strong consistency for ledgers, later extraction possible |
| AD-2 | PostgreSQL 15+ as system of record | Constraints, triggers and transactions enforce compliance rules |
| AD-3 | Progressive web app for phones and tablets, offline-first | Hardware independence (ARC-3); field work without signal |
| AD-4 | Device parent with child classes | Business code never touches hardware APIs |
| AD-5 | Jurisdiction parent with child objects; rules as dated policy rows | Release 1 is Minnesota; other states are added as children (ARC-4) |
| AD-6 | All external systems via IntegrationAdapter and transactional outbox | Retries, idempotency, dead-letter, vendor swap (OI-7, OI-8) |
| AD-7 | Append-only ledgers with a hash-chained audit log | Controlled-substance and custody evidence; DEA registrants keep records at least two years ([DEA Practitioner's Manual](https://www.deadiversion.usdoj.gov/GDP/(DEA-DC-071)(EO-DEA226)_Practitioner's_Manual_(final).pdf)) |
| AD-8 | Money in integer cents; tax rules as policy rows | No rounding drift; placeholders until counsel and accountant approve |
| AD-9 | Card data never stored; Stripe tokens only | Reduces PCI scope |
| AD-10 | Fail-closed gates: consent, Ready for Service, payment, identity | Matches the operations protocols |

## Quality attributes

| Attribute | Target |
|---|---|
| Availability | 99.9% monthly for scheduling and records; offline fallback for visits |
| Recovery | RPO 15 minutes, RTO 4 hours |
| Performance | 95th percentile API response under 500 ms; sync batch under 5 s |
| Security | MFA, RBAC and ABAC, encryption at rest and in transit, audit of PHI access |
| Retention | Medical records at least 3 years after last visit under [Minn. R. 9100.0800](https://www.revisor.mn.gov/rules/9100.0800/); records released within 2 weeks of written request; policy-driven |
| Portability | Any modern phone or tablet browser; no native lock-in |

Targets other than the cited rules are proposed defaults for owner approval.

## Module to schema map

| Module | Schema |
|---|---|
| Reference and jurisdictions | ref |
| People and roster | hr |
| Clients, patients, clinics | party |
| Intake and cases | casework |
| Scheduling and routing | sched |
| Visits and medical records | visit |
| Controlled substances | cs |
| Custody and aftercare | custody |
| Payments and accounting | fin |
| Inventory and procurement | inv |
| Messaging and surveys | comms |
| Audit, integrations, devices | platform |

## Controlled-substance and tax rules reflected

- Pentobarbital is Schedule II in Minnesota ([Minnesota Revisor](https://www.revisor.mn.gov/index/comb/topic/controlled_substances)); registrants are governed by [21 CFR 1301.12](https://www.ecfr.gov/current/title-21/chapter-II/part-1301/section-1301.12) for location registration.
- Minnesota treats cremation as not taxable and urns as taxable; a single-price cremation and urn bundle is wholly taxable ([Minnesota Department of Revenue](https://www.revenue.state.mn.us/guide/nontaxable-sales-5)).

## Technology proposal (to confirm)

Python 3.12 for the core and API, PostgreSQL 15+, TypeScript PWA, S3-compatible encrypted object store, containerized deployment in a U.S. region, OIDC identity provider. Hosting and vendors are open decisions OI-7 and OI-8.
