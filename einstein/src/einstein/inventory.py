"""Inventory rules: reorder candidates and first-expiring-first-out picking (INV group)."""
from __future__ import annotations
from dataclasses import dataclass
from datetime import date
from typing import List, Optional
from decimal import Decimal
from .errors import ValidationError


@dataclass(frozen=True)
class Lot:
    """Data format: `quantity` Decimal in the item's unit; `expiry` date | None; `quarantined` bool."""
    lot_number: str
    quantity: Decimal
    expiry: Optional[date] = None
    quarantined: bool = False


def needs_reorder(on_hand: Decimal, reorder_point: Decimal, on_order: Decimal = Decimal(0)) -> bool:
    """True when on-hand plus on-order is at or below the reorder point."""
    if on_hand < 0 or reorder_point < 0:
        raise ValidationError("Quantities must be non-negative")
    return on_hand + on_order <= reorder_point


def pick_fefo(lots: List[Lot], needed: Decimal, today: date) -> List[tuple]:
    """Pick from non-expired, non-quarantined lots, earliest expiry first.

    Returns list of (lot_number, quantity). Raises ValidationError if stock is insufficient.
    """
    usable = [l for l in lots if not l.quarantined and (l.expiry is None or l.expiry >= today)]
    usable.sort(key=lambda l: (l.expiry is None, l.expiry or date.max))
    picks, left = [], needed
    for l in usable:
        take = min(l.quantity, left)
        if take > 0:
            picks.append((l.lot_number, take)); left -= take
        if left == 0:
            return picks
    raise ValidationError("Insufficient usable stock", short_by=str(left))
