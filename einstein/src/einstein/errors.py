"""Typed error hierarchy (Coding Standards section 4).

Data format: every error carries a stable machine `code` (str), a safe human
`message` (str, never PHI/PII) and an optional `context` dict of non-sensitive ids.
"""
from __future__ import annotations


class EinsteinError(Exception):
    """Base class. Never raise it directly; use a subclass."""
    code = "EINSTEIN_ERROR"
    retryable = False

    def __init__(self, message: str, **context: object) -> None:
        super().__init__(message)
        self.message = message
        self.context = context


class ValidationError(EinsteinError):
    """Input failed validation. Not retryable."""
    code = "VALIDATION"


class GateBlockedError(EinsteinError):
    """A required gate (consent, Ready for Service, payment) is not satisfied. Fail closed."""
    code = "GATE_BLOCKED"


class InvalidTransitionError(EinsteinError):
    """State machine rejected a transition."""
    code = "INVALID_TRANSITION"


class ComplianceError(EinsteinError):
    """A regulatory rule (controlled substances, custody, retention) would be violated."""
    code = "COMPLIANCE"


class DiscrepancyError(ComplianceError):
    """Controlled-substance balance does not reconcile. Locks the container."""
    code = "CS_DISCREPANCY"


class IntegrationError(EinsteinError):
    """External system failed. Retryable with backoff, then dead-lettered."""
    code = "INTEGRATION"
    retryable = True


class CapabilityError(EinsteinError):
    """Device lacks a required capability."""
    code = "DEVICE_CAPABILITY"
