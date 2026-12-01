# Einstein

Core design and domain code for the Anamora in-home pet end-of-life service (Release 1: Minnesota Twin Cities).

## Layout
- `docs/` architecture, coding standards, ERD and schema, data dictionary, test plan, user guides
- `diagrams/` architecture and ERD images (`make_arch.py`, `make_erd.py` regenerate them)
- `db/` PostgreSQL schema, integrity triggers, seed, comments and database tests
- `src/einstein/` domain core; `tests/` pytest suite
- `ci/einstein-ci.yml` workflow template; copy it to the repository root `.github/workflows/` to enable it

## Run locally
    pip install pytest pytest-cov
    python -m pytest tests
    python tools/check_forbidden.py
    npm ci && node db/validate.mjs && node db/run_tests.mjs

## Rules
Never commit patient, client or payment data, keys or tokens. Use synthetic data only. See `docs/Coding-Standards.md`.
