"""Jurisdiction parent and children. State specifics live in child objects only (ARC-4)."""
from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, Optional
from .errors import ValidationError


class Jurisdiction(ABC):
    """Abstract jurisdiction. Data format: `code` str, `parent` Jurisdiction | None."""
    code: str
    parent: Optional["Jurisdiction"] = None

    @abstractmethod
    def tax_rate_millibp(self, item_kind: str) -> int:
        """Rate in 1/100,000 units (6.875% -> 6875) for item_kind in {'cremation','urn','memorial','service'}."""

    @abstractmethod
    def record_retention_years(self) -> int: ...

    @abstractmethod
    def records_release_days(self) -> int: ...


@dataclass
class MinnesotaState(Jurisdiction):
    """Minnesota. Cremation service is not taxable; urns are (MN DOR). Rates are PLACEHOLDERS pending counsel/CPA."""
    code: str = "US-MN"
    parent: Optional[Jurisdiction] = None
    state_rate: int = 6875

    def tax_rate_millibp(self, item_kind: str) -> int:
        return {"cremation": 0, "service": 0}.get(item_kind, self.state_rate)

    def record_retention_years(self) -> int: return 3       # Minn. R. 9100.0800 (placeholder to confirm)
    def records_release_days(self) -> int: return 14


@dataclass
class TwinCitiesMetro(Jurisdiction):
    """Release 1 child: adds local add-on tax per county. Delegates everything else to parent."""
    parent: Jurisdiction = None  # type: ignore[assignment]
    code: str = "US-MN-TC"
    local_add_on: Dict[str, int] = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.parent is None:
            raise ValidationError("TwinCitiesMetro requires a parent jurisdiction")
        self.local_add_on = self.local_add_on or {}

    def tax_rate_millibp(self, item_kind: str) -> int:
        base = self.parent.tax_rate_millibp(item_kind)
        return base + (self.local_add_on.get(item_kind, 0) if base else 0)

    def record_retention_years(self) -> int: return self.parent.record_retention_years()
    def records_release_days(self) -> int: return self.parent.records_release_days()
