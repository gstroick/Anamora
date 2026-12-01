"""Money value object. Amounts are integer cents; floats are forbidden (FP-3)."""
from __future__ import annotations
from dataclasses import dataclass
from .errors import ValidationError


@dataclass(frozen=True)
class Money:
    """Immutable amount in minor units.

    Data format: `cents` int (may be negative for refunds), `currency` ISO 4217 str.
    """
    cents: int
    currency: str = "USD"

    def __post_init__(self) -> None:
        if isinstance(self.cents, bool) or not isinstance(self.cents, int):
            raise ValidationError("Money.cents must be an int", got=type(self.cents).__name__)

    def __add__(self, o: "Money") -> "Money":
        self._same(o); return Money(self.cents + o.cents, self.currency)

    def __sub__(self, o: "Money") -> "Money":
        self._same(o); return Money(self.cents - o.cents, self.currency)

    def _same(self, o: "Money") -> None:
        if self.currency != o.currency:
            raise ValidationError("Currency mismatch")

    def times_rate_bp(self, basis_points: int) -> "Money":
        """Multiply by a rate expressed in 1/100,000 units (6.875% -> 6875). Rounds half up to the cent."""
        num = self.cents * basis_points
        q, r = divmod(abs(num), 100_000)
        if r * 2 >= 100_000:
            q += 1
        return Money(q if num >= 0 else -q, self.currency)

    def __str__(self) -> str:
        sign = "-" if self.cents < 0 else ""
        d, c = divmod(abs(self.cents), 100)
        return f"{sign}${d}.{c:02d}"
