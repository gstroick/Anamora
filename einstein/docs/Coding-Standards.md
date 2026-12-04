# Einstein Coding Standards

Applies to all Einstein code (Python 3.12+ core, TypeScript clients, SQL). Requirement references: ARC-6 and ARC-7 (commenting), ARC-3 and ARC-4 (device and jurisdiction isolation), SEC and NFR groups.

## 1. Principles

1. Fail closed. When a gate, consent, authorization or reconciliation cannot be proven, refuse the action.
2. Domain code depends on abstract parents (Party, Case, Jurisdiction, Policy, Item, Device, IntegrationAdapter). Specifics live in children or configuration rows.
3. Append-only records stay append-only. Corrections are new rows that reference the original.
4. Readable beats clever. Every module, class and function states its purpose and the format of its data.

## 2. Layering rules

| Layer | May import | Must not import |
|---|---|---|
| Domain (`einstein/*.py`) | standard library, other domain modules | database drivers, HTTP clients, device SDKs |
| Application services | Domain, repository interfaces | adapters directly (use interfaces) |
| Repositories | Domain, database driver | other modules' tables (own schema only) |
| Adapters | Domain errors, HTTP client | Application services |
| Clients (PWA, desktop) | generated API client | database or adapter code |

Each module owns one database schema. Cross-module data access goes through that module's service interface or the event outbox.

## 3. Comment and docstring rules (ARC-6, ARC-7)

Every module, class and function has a docstring that states:

1. Purpose in one sentence (what, not how).
2. Data formats: types, units, ranges, nullability, time zone, and identifier format for every parameter, field and return value.
3. Errors raised, by typed class.
4. Side effects (database writes, events, external calls).

Rules:

- Units are explicit in names or docs: `volume_ul` (microlitres), `amount_cents`, `due_at` (UTC, timezone-aware).
- Comments explain why, never restate the line. Link the requirement ID (for example `# CS-7: lock on variance`).
- Regulatory rules cite their source in the comment (rule number or document section).
- Every database table has a `COMMENT ON` stating its purpose (to be added to the baseline schema before release; none exist yet). The data dictionary is generated from the catalog.
- A public function without a docstring fails the lint step.

Example:

```python
def reconcile(self, counted_ul: int) -> None:
    """Compare the physical count with the ledger balance (CS-7).

    counted_ul: int, microlitres, >= 0.
    Raises DiscrepancyError when counted_ul != balance_ul; the container is locked first.
    Side effects: sets self.locked; caller must persist and open a discrepancy record.
    """
```

## 4. Error handling

### 4.1 Typed hierarchy

All errors derive from `EinsteinError` (`einstein/errors.py`) with a stable `code`, a safe `message` and a `context` dict of non-sensitive ids.

| Class | Meaning | Retry |
|---|---|---|
| ValidationError | Bad input | No |
| GateBlockedError | Consent, Ready for Service, payment or hold gate unmet | No |
| InvalidTransitionError | State machine rejected the move | No |
| ComplianceError / DiscrepancyError | Regulatory rule or balance breach | No |
| IntegrationError | External system failure | Yes, with backoff |
| CapabilityError | Device lacks capability | No |

### 4.2 Rules

1. Raise the most specific typed error. Never raise bare `Exception`.
2. Catch only what you can handle. Never swallow: a handler must recover, translate (with `raise ... from e`) or re-raise.
3. Errors cross layer boundaries as typed errors; the API layer maps `code` to HTTP status and a user-safe body.
4. Fail closed: an error during a gate check means the gate is not passed.
5. Multi-step writes run in one transaction. Partial success is not allowed for ledgers, payments or custody.
6. Log once, at the boundary that handles the error, with `code`, correlation id and context ids.
7. User-facing messages never reveal internals, SQL, stack traces or other people's data.

### 4.3 Idempotency and retries

- Every external call and webhook has an idempotency key; webhook event ids are stored with a unique constraint.
- Retry only `retryable` errors: exponential backoff (1 s, 2 s, 4 s ... capped), maximum attempts per adapter policy, jitter in production.
- After the final failure write a dead-letter record (key and error code only) and raise an operations alert.
- Each adapter has a circuit breaker; an open breaker returns `IntegrationError` immediately.

### 4.4 Offline devices

Queued actions carry a client-generated id. The server accepts each id once. Append-only entries never conflict; mutable records merge field-by-field or enter a review queue. Never silently discard a queued action.

## 5. Forbidden patterns

| ID | Forbidden | Use instead |
|---|---|---|
| FP-1 | SQL built by string concatenation or f-strings | Parameterized queries or the query builder |
| FP-2 | Secrets, keys or tokens in code, config files or logs | Secret manager; environment injection at runtime |
| FP-3 | Floating-point money or tax math | `Money` in integer cents; rates in 1/100,000 units |
| FP-4 | Hardware or OS API calls outside a Device child | `Device` capabilities |
| FP-5 | Bare `except:` or `except Exception: pass` | Typed handling (section 4.2) |
| FP-6 | UPDATE or DELETE on append-only tables (use entries, custody events, audit log, state histories) | Insert a correcting row |
| FP-7 | Storing card numbers, CVV or bank details | Stripe tokens and ids only |
| FP-8 | Backfilling or editing signed clinical records | Dated addendum signed by the author |
| FP-9 | State or city specific logic (`if state == "MN"`) in parent classes or services | Jurisdiction child or policy row |
| FP-10 | PHI or PII in logs, URLs, error messages, analytics events or test fixtures | Opaque ids; synthetic data |
| FP-11 | Calling an external system outside an adapter | `IntegrationAdapter` child via outbox |
| FP-12 | Naive datetimes or local time storage | Timezone-aware UTC; convert at the edge |
| FP-13 | Hard deletes of business records | Status change plus audit; retention job |
| FP-14 | Skipping a gate through an admin or debug flag | Documented override with approver, reason and audit row |
| FP-15 | Reading another module's tables | Service interface or event |
| FP-16 | Magic numbers for regulatory values (days, rates, thresholds) | Policy rows with effective dates |
| FP-17 | Disabling tests, lint or type checks to merge | Fix the cause |
| FP-18 | Production data in non-production environments | Masked or synthetic data |
| FP-19 | Catch-all HTTP retries on non-idempotent calls without a key | Idempotency key |
| FP-20 | Wildcard imports and mutable default arguments | Explicit imports; `None` sentinel |

CI scans for FP-1, FP-2, FP-3, FP-5, FP-6, FP-10 and FP-12 with static rules and fails the build.

## 6. Language style

Python: PEP 8, type hints on every signature, `from __future__ import annotations`, `dataclass(frozen=True)` for value objects, ruff and mypy in strict mode, maximum function length 50 lines, cyclomatic complexity 10.

TypeScript: strict mode, no `any`, generated API types, ESLint and Prettier.

SQL: lowercase snake_case, schema-qualified names, every foreign key indexed, `timestamptz` for time, `numeric(12,2)` only where cents integers are not used, enums or lookup tables for closed sets.

Naming: modules are nouns, functions are verbs, booleans start with `is_`, `has_` or `can_`.

## 7. Security rules

- Role-based access plus attribute checks (own cases, own region) on every endpoint; deny by default.
- Multi-factor authentication for all staff. Session timeout 15 minutes idle on shared devices.
- Encrypt in transit (TLS 1.2+) and at rest; field-level encryption for government ids and signatures.
- Validate all input at the edge with schemas; encode all output.
- Webhooks: verify signature, reject replays, respond fast, process asynchronously.
- Dependencies pinned and scanned weekly; critical findings patched within 7 days.
- Access to PHI and controlled-substance data writes an audit row (who, what, when, why).
- Privacy requests (Minnesota Consumer Data Privacy Act) have a due date set by trigger and a queue ([Minnesota Attorney General](https://ag.state.mn.us/Office/Communications/2025/07/28_MCDPA.asp)).

## 8. Database and migration standards

- Migrations are forward-only, numbered, reviewed, and tested on a copy before release.
- No destructive change without a two-step deploy (add, migrate, remove).
- Integrity lives in the database as well as in code: constraints, triggers for append-only tables, hash-chained audit log.
- Seed data (rates, policies) is versioned and marked as placeholder until approved.

## 9. Logging and observability

- Structured JSON logs: timestamp (UTC), level, correlation id, module, `code`, ids only.
- Levels: ERROR for unhandled or compliance failures, WARN for retries and gate refusals, INFO for state changes.
- Metrics: gate refusals, retry counts, dead-letter depth, reconciliation variances, sync lag.
- Alerts: any controlled-substance variance, dead-letter growth, audit chain break, webhook failure rate.

## 10. Testing standards

| Area | Target |
|---|---|
| Overall line coverage | 85% minimum |
| Controlled-substance math, tax rules, gates, state machines | 100% line and branch |
| Database triggers | One behavior test per trigger (24 exist) |
| Adapters | Contract tests with recorded fixtures; failure and retry paths |
| End-to-end | The acceptance examples AC-1 to AC-5 |

Rules: tests are deterministic (injected clock and sleep), use synthetic data, and cover the failure path of every gate. A bug fix starts with a failing test.

## 11. Review checklist

1. Docstrings state purpose and data formats.
2. No forbidden pattern (section 5).
3. Errors are typed and none are swallowed.
4. Gates fail closed; override paths audited.
5. Money in cents; time in UTC.
6. No PHI or PII in logs or tests.
7. Jurisdiction and device specifics are in children.
8. Tests cover success and failure paths; coverage targets met.
9. Migration is reversible by procedure and has been run on a copy.
10. Requirement IDs referenced in code and pull request.

## 12. Tooling

ruff, mypy, pytest with coverage, bandit, a secrets scanner, dependency audit, SQL linter, and a custom check for FP-1 to FP-20 patterns, all required in CI before merge. Two reviewers are required for changes to controlled-substance, payment, custody, audit or migration code.
