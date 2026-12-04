import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "src"))
import pytest
from einstein.money import Money
from einstein.errors import *
from einstein.cases import IntakeCase, AftercareCase, RFS_ITEMS
from einstein.jurisdiction import MinnesotaState, TwinCitiesMetro
from einstein.tax import LineItem, tax_for
from einstein.controlled_substances import Container, UseEntry
from einstein.devices import PhoneDevice, ZebraLabelPrinter
from einstein.retry import call_with_retry


def test_money_integer_only():
    with pytest.raises(ValidationError): Money(1.5)
    assert str(Money(12345)) == "$123.45" and str(Money(-5)) == "-$0.05"

def test_rounding_half_up():
    assert Money(10000).times_rate_bp(6875).cents == 688   # 687.5 -> 688

def _mn(): return TwinCitiesMetro(parent=MinnesotaState())

def test_cremation_untaxed_urn_taxed_bundle_taxed():
    j = _mn()
    c = LineItem("cremation", "cremation", Money(20000))
    u = LineItem("urn", "urn", Money(10000))
    assert tax_for([c], j).cents == 0
    assert tax_for([u], j).cents == 688
    b = LineItem("bundle", "cremation", Money(30000), bundled_with_urn=True)
    assert tax_for([b], j).cents == 2063

def test_child_requires_parent():
    with pytest.raises(ValidationError): TwinCitiesMetro()

def _walk_to_ops(c):
    for s in ["contact_attempted","screening","clinical_review","safety_review","records_pending",
              "consent_pathway","payment_pending","aftercare_selected","operations_review"]:
        c.transition(s, "u1")

def test_rfs_gate_blocks_then_passes():
    c = IntakeCase("c1"); _walk_to_ops(c)
    with pytest.raises(GateBlockedError): c.transition("ready_for_service", "u1")
    for k in RFS_ITEMS: c.flags[k] = True
    c.transition("ready_for_service", "u1")
    assert c.machine.state == "ready_for_service"

def test_payment_gate_before_schedule():
    c = IntakeCase("c2"); _walk_to_ops(c)
    for k in RFS_ITEMS: c.flags[k] = True
    c.transition("ready_for_service", "u1")
    with pytest.raises(GateBlockedError): c.transition("scheduled", "u1")
    c.payment_secured = True; c.transition("scheduled", "u1")

def test_invalid_transition_and_history():
    c = IntakeCase("c3")
    with pytest.raises(InvalidTransitionError): c.transition("completed", "u1")
    c.transition("contact_attempted", "u1")
    assert len(c.machine.history) == 1

def test_aftercare_identity_gate_and_hold():
    a = AftercareCase("a1")
    for s in ["custody_confirmed","in_transit","at_partner","processing","ready_for_return"]: a.transition(s,"u")
    with pytest.raises(GateBlockedError): a.transition("return_scheduled","u")
    a.transition("identity_hold","u"); a.transition("ready_for_return","u")
    a.identity_verified = True; a.transition("return_scheduled","u")

def _e(**k):
    d = dict(patient_id="p", volume_drawn_ul=5000, volume_administered_ul=4500, volume_wasted_ul=500, consent_signed=True, witness_id="w")
    d.update(k); return UseEntry(**d)

def test_cs_requires_consent_and_balance_math():
    c = Container("k", 100000)
    with pytest.raises(GateBlockedError): c.record_use(_e(consent_signed=False))
    with pytest.raises(ValidationError): c.record_use(_e(volume_wasted_ul=100))
    c.record_use(_e()); assert c.balance_ul == 95000

def test_cs_variance_locks():
    c = Container("k", 100000); c.record_use(_e())
    c.reconcile(95000)
    with pytest.raises(DiscrepancyError): c.reconcile(94000)
    assert c.locked
    with pytest.raises(GateBlockedError): c.record_use(_e())

def test_device_capabilities():
    with pytest.raises(CapabilityError): ZebraLabelPrinter().capture_signature()
    with pytest.raises(CapabilityError): ZebraLabelPrinter().scan_code()
    assert Capability_ok()

def Capability_ok():
    from einstein.devices import Capability
    return Capability.SIGNATURE in PhoneDevice.capabilities

def test_retry_backoff_and_dead_letter():
    calls, delays, dl = [], [], []
    def f():
        calls.append(1); raise IntegrationError("down")
    with pytest.raises(IntegrationError): call_with_retry(f, 3, delays.append, dl, "evt-1")
    assert len(calls) == 3 and delays == [1.0, 2.0] and dl == [{"key": "evt-1", "error": "INTEGRATION"}]

def test_retry_nonretryable_not_swallowed():
    def f(): raise ValidationError("bad")
    with pytest.raises(ValidationError): call_with_retry(f, 3, lambda s: None, [], "k")


# ---- visit, scheduling, inventory ----
from datetime import date
from decimal import Decimal
from einstein.visit import MedicalRecord, Visit
from einstein.scheduling import Appointment, evening_readiness
from einstein.inventory import Lot, needs_reorder, pick_fefo

def test_signed_record_locked_addendum_only():
    r = MedicalRecord("v1", "note"); r.sign("vet")
    with pytest.raises(ComplianceError): r.edit("changed")
    r.add_addendum("vet", "correction"); assert len(r.addenda) == 1

def test_cannot_sign_empty_or_addend_unsigned():
    r = MedicalRecord("v1")
    with pytest.raises(GateBlockedError): r.sign("vet")
    with pytest.raises(GateBlockedError): r.add_addendum("vet", "x")

def test_visit_gates():
    v = Visit("v")
    with pytest.raises(GateBlockedError): v.require_consent()
    with pytest.raises(GateBlockedError): v.release_remains()
    v.consent_signed = v.death_confirmed = True; v.require_consent(); v.release_remains()

def test_appointment_gates():
    a = Appointment("a1")
    a.machine.move("held", "u")
    with pytest.raises(GateBlockedError): a.machine.move("scheduled", "u")
    a.case_ready = True; a.machine.move("scheduled", "u")
    with pytest.raises(GateBlockedError): a.machine.move("confirmed", "u")
    a.payment_secured = True; a.machine.move("confirmed", "u")

def test_evening_readiness():
    evening_readiness([])
    with pytest.raises(GateBlockedError): evening_readiness(["kit missing"])

def test_reorder_and_fefo():
    assert needs_reorder(Decimal(3), Decimal(5)) and not needs_reorder(Decimal(3), Decimal(5), Decimal(10))
    lots = [Lot("B", Decimal(5), date(2027,3,1)), Lot("A", Decimal(5), date(2027,1,1)),
            Lot("Q", Decimal(9), date(2026,12,5), True), Lot("X", Decimal(9), date(2026,1,1))]
    assert pick_fefo(lots, Decimal(7), date(2026,12,1)) == [("A", Decimal(5)), ("B", Decimal(2))]
    with pytest.raises(ValidationError): pick_fefo(lots, Decimal(50), date(2026,12,1))


# ---- edge cases ----
from einstein.devices import Device, Capability

def test_blocking_tasks_listed_in_rfs_gate():
    c = IntakeCase("e1"); c.blocking_tasks = 2
    assert "2 blocking task(s)" in c.gates()

def test_aftercare_gates_list_identity_then_clear():
    a = AftercareCase("e2")
    assert a.gates() == ["identity"]
    a.identity_verified = True; assert a.gates() == []

def test_cs_rejects_zero_negative_and_overdraw():
    c = Container("k", 1000)
    for v in (0, -5, 2000):
        with pytest.raises(ValidationError): c.record_use(_e(volume_drawn_ul=v, volume_administered_ul=v, volume_wasted_ul=0))
    assert c.balance_ul == 1000 and c.ledger == []

def test_cs_exact_empty_and_failed_entry_leaves_ledger_unchanged():
    c = Container("k", 5000); c.record_use(_e()); assert c.balance_ul == 0
    with pytest.raises(ValidationError): c.record_use(_e())
    assert len(c.ledger) == 1

class _Scanner(Device):
    capabilities = frozenset({Capability.SCANNER, Capability.SIGNATURE})
    def _scan(self): return "QR-1"
    def _signature(self): return b"png"

def test_device_scan_and_signature_paths():
    d = _Scanner(); assert d.scan_code() == "QR-1" and d.capture_signature() == b"png"
    with pytest.raises(NotImplementedError): PhoneDevice().scan_code()
    with pytest.raises(CapabilityError): PhoneDevice().capture_signature()

def test_inventory_negative_quantities_rejected():
    with pytest.raises(ValidationError): needs_reorder(Decimal(-1), Decimal(5))
    with pytest.raises(ValidationError): needs_reorder(Decimal(1), Decimal(-5))

def test_money_subtract_and_currency_mismatch():
    assert (Money(500) - Money(200)).cents == 300
    with pytest.raises(ValidationError): Money(1) + Money(1, "EUR")
    with pytest.raises(ValidationError): Money(True)

def test_negative_tax_rounding_symmetry():
    assert Money(-10000).times_rate_bp(6875).cents == -688

def test_retry_zero_attempts_and_success_first_try():
    with pytest.raises(AssertionError): call_with_retry(lambda: 1, 0, lambda s: None, [], "k")
    assert call_with_retry(lambda: 7, 3, lambda s: None, [], "k") == 7

def test_unsigned_record_can_be_edited():
    r = MedicalRecord("v9", "a"); r.edit("b"); assert r.text == "b"
