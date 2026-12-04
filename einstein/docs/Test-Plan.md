# Einstein Test Plan

| Level | Scope | Tool | Status |
|---|---|---|---|
| Unit (domain) | Money, state machines, gates, tax, controlled-substance math, device capabilities, retry | pytest, `tests/test_core.py` | 29 tests pass, 100% line coverage including controlled-substance, case, tax and state-machine modules |
| Database behavior | Triggers, constraints, views | pglite, `db/run_tests.mjs` | 24 tests pass |
| Contract | Each adapter with recorded fixtures | to build | Planned |
| End-to-end | Acceptance examples AC-1 to AC-5 from the Requirements Specification | to build | Planned |
| Security | Authorization matrix, input validation, dependency scan | to build | Planned |
| Offline sync | Queue, replay, conflict policy | to build | Planned |
| Usability | Each role completes its core flow on phone and tablet | to build | Planned |

Coverage targets: 85% overall; 100% for controlled-substance math, tax, gates and state machines. See Coding Standards section 10.

CI: `ci/einstein-ci.yml` (copy to `.github/workflows/` to activate) runs the forbidden-pattern check, pytest with an 85% coverage floor, and the database tests on every push.
