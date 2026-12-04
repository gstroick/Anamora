# Traceability Matrix (Summary)

Requirement groups from the Requirements Specification mapped to design and test artifacts.

| Group | Architecture | Schema | Code | Tests |
|---|---|---|---|---|
| ARC (architecture) | Diagrams 2 to 7 | platform, ref | `devices.py`, `jurisdiction.py`, `state_machine.py` | test_core: devices, jurisdiction |
| INT (intake) | Diagram 7 | casework | `cases.py` | RFS and payment gate tests |
| PAY (payments) | Diagram 5 | fin | `money.py`, `tax.py` | money and tax tests |
| SCH (scheduling) | Diagram 7 | sched | `scheduling.py` | appointment and readiness tests |
| VIS (visit) | Diagram 4 | visit | `visit.py` | record lock, visit gate tests, DB tests |
| CS (controlled substances) | Diagram 7 | cs | `controlled_substances.py` | CS tests, DB tests |
| COC (custody) | Diagram 7 | custody | `cases.py` (aftercare) | aftercare tests, DB tests |
| AFT (aftercare) | Diagram 7 | custody | `cases.py` | aftercare tests |
| INV (inventory) | Diagram 2 | inv | `inventory.py` | reorder and FEFO tests |
| RPT / SUR | Diagram 2 | comms, views | not yet | DB views |
| SEC / NFR | Diagram 6 | platform | `errors.py`, `retry.py` | retry tests, DB audit tests |

Detailed requirement-level tracing will be added as each module is built.
