"""Device abstraction (ARC-3). Business code requests capabilities, never hardware APIs."""
from __future__ import annotations
from abc import ABC, abstractmethod
from enum import Enum
from typing import FrozenSet
from .errors import CapabilityError


class Capability(str, Enum):
    CAMERA = "camera"; SCANNER = "scanner"; SIGNATURE = "signature"; GPS = "gps"; PRINTER = "printer"; PAYMENT = "payment"


class Device(ABC):
    """Parent device. Children set `capabilities` and implement the primitive operations."""
    capabilities: FrozenSet[Capability] = frozenset()

    def require(self, cap: Capability) -> None:
        if cap not in self.capabilities:
            raise CapabilityError("Device lacks capability", capability=cap.value, device=type(self).__name__)

    def scan_code(self) -> str:
        """Return scanned QR/barcode text (str). Requires CAMERA or SCANNER."""
        if Capability.SCANNER not in self.capabilities:
            self.require(Capability.CAMERA)
        return self._scan()

    def capture_signature(self) -> bytes:
        """Return PNG bytes of a signature. Requires SIGNATURE."""
        self.require(Capability.SIGNATURE)
        return self._signature()

    @abstractmethod
    def _scan(self) -> str: ...
    def _signature(self) -> bytes: raise CapabilityError("Not implemented")


class PhoneDevice(Device):
    capabilities = frozenset({Capability.CAMERA, Capability.GPS, Capability.SIGNATURE})
    def _scan(self) -> str: raise NotImplementedError("platform bridge")


class ZebraLabelPrinter(Device):
    capabilities = frozenset({Capability.PRINTER})
    def _scan(self) -> str: raise CapabilityError("Printer cannot scan")
