"""Generic, table-driven state machine used by Intake and Aftercare cases (ARC-10)."""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Callable, Dict, List, Optional, Set, Tuple
from .errors import InvalidTransitionError, GateBlockedError

Guard = Callable[["StateMachine"], Optional[str]]  # returns None if OK, else reason string


@dataclass
class StateMachine:
    """Table-driven machine.

    Data format: `transitions` maps state(str) -> set of allowed next states;
    `guards` maps (from, to) -> list of Guard; `history` is an append-only list of
    (from, to, utc_timestamp, actor_id, reason) tuples mirroring *_state_history tables.
    """
    state: str
    transitions: Dict[str, Set[str]]
    guards: Dict[Tuple[str, str], List[Guard]] = field(default_factory=dict)
    history: List[tuple] = field(default_factory=list)

    def can(self, to: str) -> bool:
        return to in self.transitions.get(self.state, set())

    def move(self, to: str, actor_id: str, reason: str = "") -> None:
        """Move to `to`. Raises InvalidTransitionError or GateBlockedError (fail closed)."""
        if not self.can(to):
            raise InvalidTransitionError("Transition not allowed", frm=self.state, to=to)
        for g in self.guards.get((self.state, to), []):
            why = g(self)
            if why:
                raise GateBlockedError(why, frm=self.state, to=to)
        self.history.append((self.state, to, datetime.now(timezone.utc), actor_id, reason))
        self.state = to
