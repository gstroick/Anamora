# Einstein Object Architecture: Supplementary Notes

Companion to `Einstein-Object-Architecture.svg`. Source: `einstein/src/einstein/*.py` (13 modules). All instance values come from the unit tests or are marked illustrative in the diagram.

## Families (parent and children)

| Family | Parent | Children | Why it exists |
|---|---|---|---|
| Errors | `EinsteinError` | `ValidationError`, `GateBlockedError`, `InvalidTransitionError`, `ComplianceError` (child `DiscrepancyError`), `IntegrationError`, `CapabilityError` | One typed root with stable machine codes; only `IntegrationError` is retryable |
| Cases | `Case` (abstract) | `IntakeCase` (15 states), `AftercareCase` (9 path states plus 5 holds; the database models 18 states) | Shared transition behaviour; each child supplies its own `gates()` and guard table |
| Devices | `Device` (abstract) | `PhoneDevice`, `ZebraLabelPrinter` | Business code asks for a `Capability`, never a hardware API |
| Jurisdictions | `Jurisdiction` (abstract) | `MinnesotaState`, `TwinCitiesMetro` | State and local rules live only in child objects; new states are new children |

## Relationships

- Composition: each `Case` and each `Appointment` owns one `StateMachine`; a `Container` owns its append-only ledger of `UseEntry` records.
- Self-association: `Jurisdiction.parent` (0..1). `TwinCitiesMetro` requires a parent and delegates retention and release rules to it.
- Dependencies: `tax_for` takes `LineItem` values and a `Jurisdiction`; `call_with_retry` retries only `IntegrationError`; `pick_fefo` works on `Lot` values.
- Value objects are immutable: `Money`, `LineItem`, `UseEntry`, `Lot`.

## Business rules enforced by the objects

| Object | Rule |
|---|---|
| `IntakeCase` | Ready for Service needs all 7 checklist items and no blocking tasks; scheduling needs payment secured |
| `AftercareCase` | Return scheduling needs verified identity; any of 5 holds can interrupt and release back |
| `Visit` | No procedure without signed consent; no custody release before death is confirmed |
| `MedicalRecord` | Cannot sign when empty; signed text is locked and changes become addenda |
| `Container` | Draw must equal administered plus wasted; any count variance locks the container |
| `Money` | Integer cents only; rate multiplication rounds half up |
| `Appointment` | Held to scheduled needs case ready; scheduled to confirmed needs payment |
| `Lot` | First-expiring-first-out; expired and quarantined lots are skipped |

## Class to table mapping

See lane 6 of the diagram. Classes persist to the tables shown in `Einstein-Database-Schema.svg`.

## Known limits

- `AftercareCase` is a condensed model; the full 18-state list is in `custody.aftercare_state`.
- Tax rates in `MinnesotaState` and the add-on in the example `TwinCitiesMetro` instance are placeholders pending accountant review; the web interface carries the quarterly metro rate table.
