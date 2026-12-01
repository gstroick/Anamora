# Open Issues: Recommended Defaults

The software is built to run with these defaults. Each needs a named owner to confirm.

| ID | Issue | Recommended default | Owner to confirm |
|---|---|---|---|
| OI-1 | Payment timing conflict across manuals | Stricter rule: payment secured before the appointment is confirmed. Configurable policy row `payment_gate` | Owner |
| OI-2 | Ready-for-Service approvers not named | Care Coordinator completes checklist; Medical Director approves clinical and safety items | Owner, Medical Director |
| OI-3 | Screening questions for bite, rabies and court orders | Add three mandatory screening items that block Ready for Service until answered | Medical Director, counsel |
| OI-4 | Clinical coding system | Free-text with optional tags in Release 1; add coded fields later | Medical Director |
| OI-5 | Approval of Operations Protocols Draft 0.2 | Treat as working baseline; changes tracked as policy versions | Owner |
| OI-6 | Twin Cities transport and storage rules | Configure as policy rows on the TwinCitiesMetro child once counsel confirms | Counsel |
| OI-7 | Crematory API | Start with manual and email adapter; swap when partner offers an API | Operations |
| OI-8 | HR and QuickBooks vendors | Adapter interfaces first; pick vendors after a short trial | Owner |
| OI-9 | Angel Fund | Model as a fund ledger with a manual approval step; no automation in Release 1 | Owner |

