"""Scheduling rules: appointment status flow and evening readiness (SCH group)."""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import List
from .state_machine import StateMachine
from .errors import GateBlockedError

APPT_FLOW = {"offered": {"held", "cancelled"}, "held": {"scheduled", "cancelled"},
             "scheduled": {"confirmed", "cancelled"}, "confirmed": {"in_progress", "cancelled", "no_access"},
             "in_progress": {"completed"}, "completed": set(), "cancelled": set(), "no_access": set()}


@dataclass
class Appointment:
    """Data format: `case_ready` bool (Ready for Service reached), `payment_secured` bool."""
    appointment_id: str
    case_ready: bool = False
    payment_secured: bool = False
    machine: StateMachine = field(init=False)

    def __post_init__(self) -> None:
        guards = {("held", "scheduled"): [lambda m: None if self.case_ready else "Case is not Ready for Service"],
                  ("scheduled", "confirmed"): [lambda m: None if self.payment_secured else "Payment gate not satisfied"]}
        self.machine = StateMachine("offered", APPT_FLOW, guards)


def evening_readiness(open_items: List[str]) -> None:
    """Raise GateBlockedError listing every open item for tomorrow's route (kits, drugs, documents)."""
    if open_items:
        raise GateBlockedError("Evening readiness incomplete: " + "; ".join(open_items))
