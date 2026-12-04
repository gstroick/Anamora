"""Visit record: consent gate, signed-record lock and addenda (VIS group, FP-8)."""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List
from .errors import GateBlockedError, ComplianceError


@dataclass
class MedicalRecord:
    """Clinical entry for one visit.

    Data format: `text` str; `signed_by` employee id str | None; `addenda` append-only list of
    (utc datetime, author id, text). Once signed, `text` is immutable (FP-8): changes are addenda.
    """
    visit_id: str
    text: str = ""
    signed_by: str | None = None
    signed_at: datetime | None = None
    addenda: List[tuple] = field(default_factory=list)

    def edit(self, new_text: str) -> None:
        """Replace text. Raises ComplianceError if signed."""
        if self.signed_by:
            raise ComplianceError("Signed record is locked; add an addendum", visit=self.visit_id)
        self.text = new_text

    def sign(self, author_id: str) -> None:
        if not self.text.strip():
            raise GateBlockedError("Cannot sign an empty record")
        self.signed_by, self.signed_at = author_id, datetime.now(timezone.utc)

    def add_addendum(self, author_id: str, text: str) -> None:
        if not self.signed_by:
            raise GateBlockedError("Addenda apply only to signed records")
        self.addenda.append((datetime.now(timezone.utc), author_id, text))


@dataclass
class Visit:
    """In-home visit. `consent_signed` and `death_confirmed` are gates for any euthanasia entry."""
    visit_id: str
    consent_signed: bool = False
    death_confirmed: bool = False

    def require_consent(self) -> None:
        """Fail closed: no procedure without signed consent."""
        if not self.consent_signed:
            raise GateBlockedError("Signed consent required", visit=self.visit_id)

    def release_remains(self) -> None:
        if not self.death_confirmed:
            raise GateBlockedError("Death must be confirmed before custody", visit=self.visit_id)
