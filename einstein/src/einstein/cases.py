"""Case parent and Intake / Aftercare children."""
from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import List
from .state_machine import StateMachine
from .errors import GateBlockedError

RFS_ITEMS = ("clinical", "safety", "records", "consent_pathway", "payment", "aftercare", "operations")

# Intake: 15 states (Scope doc section 5). Ordering shown is the happy path.
INTAKE_STATES = ["inquiry", "contact_attempted", "screening", "clinical_review", "safety_review",
                 "records_pending", "consent_pathway", "payment_pending", "aftercare_selected",
                 "operations_review", "ready_for_service", "scheduled", "completed",
                 "declined_referred", "closed"]


def _linear(states: List[str], terminal: set) -> dict:
    t = {s: set() for s in states}
    for a, b in zip(states, states[1:]):
        if a not in terminal:
            t[a].add(b)
    return t


class Case(ABC):
    """Abstract parent for all cases.

    Data format: `case_id` str (uuid), `machine` StateMachine.
    """
    case_id: str
    machine: StateMachine

    @abstractmethod
    def gates(self) -> List[str]:
        """Return a list of unmet gate descriptions (empty means all gates pass)."""

    def transition(self, to: str, actor_id: str, reason: str = "") -> None:
        self.machine.move(to, actor_id, reason)


@dataclass
class IntakeCase(Case):
    """Intake case. `flags` maps each RFS checklist item to bool."""
    case_id: str
    flags: dict = field(default_factory=lambda: {k: False for k in RFS_ITEMS})
    payment_secured: bool = False
    blocking_tasks: int = 0

    def __post_init__(self) -> None:
        t = _linear(INTAKE_STATES, {"completed", "closed", "declined_referred"})
        for s in INTAKE_STATES[:-3]:
            t[s].add("declined_referred")           # may be declined at any pre-service state
        t["declined_referred"].add("closed"); t["completed"].add("closed")
        g = {("operations_review", "ready_for_service"): [lambda m: self._rfs_reason()],
             ("ready_for_service", "scheduled"): [lambda m: None if self.payment_secured else
                                                  "Payment gate: payment must be secured before scheduling"]}
        self.machine = StateMachine("inquiry", t, g)

    def _rfs_reason(self):
        missing = self.gates()
        return ("Ready for Service blocked: " + ", ".join(missing)) if missing else None

    def gates(self) -> List[str]:
        miss = [k for k, v in self.flags.items() if not v]
        if self.blocking_tasks:
            miss.append(f"{self.blocking_tasks} blocking task(s)")
        return miss


AFTERCARE_STATES = ["accepted", "custody_confirmed", "in_transit", "at_partner", "processing",
                    "ready_for_return", "return_scheduled", "returned", "complete"]
AFTERCARE_HOLDS = ["identity_hold", "authorization_hold", "custody_hold", "family_decision_pending", "partner_delay"]


@dataclass
class AftercareCase(Case):
    """Aftercare case (condensed model of the 18 schema states: main path plus the 5 holds; full list in custody.aftercare_state)."""
    case_id: str
    identity_verified: bool = False

    def __post_init__(self) -> None:
        t = _linear(AFTERCARE_STATES, {"complete"})
        for s in AFTERCARE_STATES[:-1]:
            for h in AFTERCARE_HOLDS:
                t[s].add(h)
        for h in AFTERCARE_HOLDS:
            t[h] = set(AFTERCARE_STATES[:-1])        # release back to any active state
        g = {("ready_for_return", "return_scheduled"): [lambda m: None if self.identity_verified
                                                        else "Identity must be verified before return"]}
        self.machine = StateMachine("accepted", t, g)

    def gates(self) -> List[str]:
        return [] if self.identity_verified else ["identity"]
