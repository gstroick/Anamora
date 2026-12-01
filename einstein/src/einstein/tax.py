"""Quote and tax calculation. One-price bundles of cremation + urn are wholly taxable (MN DOR guidance)."""
from __future__ import annotations
from dataclasses import dataclass
from typing import List
from .money import Money
from .jurisdiction import Jurisdiction


@dataclass(frozen=True)
class LineItem:
    """Data format: kind in {'cremation','urn','memorial','service'}; price Money; bundled bool."""
    description: str
    kind: str
    price: Money
    bundled_with_urn: bool = False


def tax_for(items: List[LineItem], j: Jurisdiction) -> Money:
    """Total tax for `items` in jurisdiction `j`. Bundled cremation+urn is taxed as an urn."""
    total = Money(0)
    for it in items:
        kind = "urn" if it.bundled_with_urn else it.kind
        total = total + it.price.times_rate_bp(j.tax_rate_millibp(kind))
    return total
