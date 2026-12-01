"""Controlled-substance ledger and reconciliation (CS-1..13). Append-only; any variance locks the container."""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import List
from .errors import ValidationError, DiscrepancyError, GateBlockedError


@dataclass(frozen=True)
class UseEntry:
    """Data format: volumes in microlitres (int) to avoid float drift; one signed consent required."""
    patient_id: str
    volume_drawn_ul: int
    volume_administered_ul: int
    volume_wasted_ul: int
    consent_signed: bool
    witness_id: str


@dataclass
class Container:
    """Controlled-substance container. `balance_ul` int; `ledger` append-only; `locked` after variance."""
    container_id: str
    balance_ul: int
    ledger: List[UseEntry] = field(default_factory=list)
    locked: bool = False

    def record_use(self, e: UseEntry) -> None:
        """Validate and append. Refuses without consent, when locked, or when parts do not sum."""
        if self.locked:
            raise GateBlockedError("Container locked pending discrepancy resolution", container=self.container_id)
        if not e.consent_signed:
            raise GateBlockedError("Signed consent required before use")
        if e.volume_drawn_ul != e.volume_administered_ul + e.volume_wasted_ul:
            raise ValidationError("drawn must equal administered + wasted")
        if e.volume_drawn_ul <= 0 or e.volume_drawn_ul > self.balance_ul:
            raise ValidationError("Invalid draw volume")
        self.balance_ul -= e.volume_drawn_ul
        self.ledger.append(e)

    def reconcile(self, counted_ul: int) -> None:
        """Compare physical count to ledger balance. Any difference locks and raises DiscrepancyError."""
        if counted_ul != self.balance_ul:
            self.locked = True
            raise DiscrepancyError("Balance variance", expected=self.balance_ul, counted=counted_ul)
