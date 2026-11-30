"""Qiskit-backed circuit builder and simulation engine."""
from __future__ import annotations

from math import pi
from typing import Any

from qiskit import QuantumCircuit, transpile
from qiskit.quantum_info import Statevector
from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel, depolarizing_error

MAX_QUBITS = 8
MAX_SHOTS = 10000
GATE_NAMES = {"h", "x", "y", "z", "s", "t", "rx", "ry", "rz", "cx", "cnot", "cz", "swap", "ccx", "mcx", "measure"}

class CircuitInputError(ValueError):
    """Raised when a circuit request is invalid."""

def build_circuit(payload: dict[str, Any], *, measurements: bool = True) -> QuantumCircuit:
    n = payload.get("qubits", 2)
    if not isinstance(n, int) or isinstance(n, bool) or not 1 <= n <= MAX_QUBITS:
        raise CircuitInputError(f"qubits must be an integer between 1 and {MAX_QUBITS}")
    gates = payload.get("gates", [])
    if not isinstance(gates, list) or len(gates) > 500:
        raise CircuitInputError("gates must be a list containing at most 500 operations")

    qc = QuantumCircuit(n, n if measurements else 0)
    for index, item in enumerate(gates):
        if not isinstance(item, dict):
            raise CircuitInputError(f"gate {index} must be an object")
        name = str(item.get("gate", "")).lower()
        if name not in GATE_NAMES:
            raise CircuitInputError(f"unsupported gate at operation {index}: {name}")
        q = item.get("qubit", 0)
        if not isinstance(q, int) or isinstance(q, bool) or not 0 <= q < n:
            raise CircuitInputError(f"invalid target qubit at operation {index}")
        if name in {"h", "x", "y", "z", "s", "t"}:
            getattr(qc, name)(q)
        elif name in {"rx", "ry", "rz"}:
            theta = item.get("theta", pi / 2)
            if not isinstance(theta, (int, float)) or isinstance(theta, bool) or abs(theta) > 100 * pi:
                raise CircuitInputError(f"invalid rotation angle at operation {index}")
            getattr(qc, name)(float(theta), q)
        elif name in {"cx", "cnot", "cz", "swap"}:
            control = item.get("control", 0)
            if not isinstance(control, int) or isinstance(control, bool) or not 0 <= control < n or control == q:
                raise CircuitInputError(f"invalid control qubit at operation {index}")
            if name in {"cx", "cnot"}:
                qc.cx(control, q)
            elif name == "cz":
                qc.cz(control, q)
            else:
                qc.swap(control, q)
        elif name == "ccx":
            c1, c2 = item.get("control1", 0), item.get("control2", 1)
            if any(not isinstance(c, int) or isinstance(c, bool) or not 0 <= c < n for c in (c1, c2)) or len({c1, c2, q}) != 3:
                raise CircuitInputError(f"CCX requires three distinct valid qubits at operation {index}")
            qc.ccx(c1, c2, q)
        elif name == "mcx":
            controls = item.get("controls", [])
            if not isinstance(controls, list) or not controls or any(not isinstance(c, int) or isinstance(c, bool) or not 0 <= c < n for c in controls) or len(set(controls + [q])) != len(controls) + 1:
                raise CircuitInputError(f"MCX requires distinct valid control qubits at operation {index}")
            qc.mcx(controls, q)
        elif name == "measure":
            if measurements:
                qc.measure(q, q)
    if measurements and not any(item.get("gate") == "measure" for item in gates):
        qc.measure(range(n), range(n))
    return qc

def _noise_model(level: float) -> NoiseModel | None:
    if not 0 <= level <= 0.2:
        raise CircuitInputError("noise must be between 0 and 0.2")
    if level == 0:
        return None
    error = depolarizing_error(level, 1)
    two_qubit_error = depolarizing_error(min(level * 1.5, 0.3), 2)
    model = NoiseModel()
    model.add_all_qubit_quantum_error(error, ["h", "x", "y", "z", "s", "t", "rx", "ry", "rz"])
    model.add_all_qubit_quantum_error(two_qubit_error, ["cx", "cz", "swap"])
    return model

def simulate(payload: dict[str, Any]) -> dict[str, Any]:
    shots = payload.get("shots", 1024)
    if not isinstance(shots, int) or isinstance(shots, bool) or not 1 <= shots <= MAX_SHOTS:
        raise CircuitInputError(f"shots must be an integer between 1 and {MAX_SHOTS}")
    noise = payload.get("noise", 0)
    if not isinstance(noise, (int, float)) or isinstance(noise, bool):
        raise CircuitInputError("noise must be a number")

    algorithm = payload.get("algorithm")
    if algorithm == "grover":
        ideal = _grover_circuit(payload.get("qubits", 3), payload.get("target", "101"))
        measured = QuantumCircuit(ideal.num_qubits, ideal.num_qubits)
        measured.compose(ideal, inplace=True)
        measured.measure(range(ideal.num_qubits), range(ideal.num_qubits))
    elif algorithm == "teleportation":
        ideal = _teleportation_preparation()
        measured = _teleportation_circuit()
    else:
        measured = build_circuit(payload, measurements=True)
        ideal = build_circuit(payload, measurements=False)
    state = Statevector.from_instruction(ideal)
    backend = AerSimulator(noise_model=_noise_model(float(noise)))
    compiled = transpile(measured, backend, optimization_level=1)
    result = backend.run(compiled, shots=shots, seed_simulator=payload.get("seed", 42)).result()
    counts = result.get_counts()
    probs = {format(i, f"0{ideal.num_qubits}b"): round(float(abs(a) ** 2), 8)
             for i, a in enumerate(state.data)}
    amplitudes = [{"basis": format(i, f"0{ideal.num_qubits}b"),
                   "real": round(float(a.real), 8), "imag": round(float(a.imag), 8)}
                  for i, a in enumerate(state.data)]
    gate_count = sum(1 for instruction in measured.data if instruction.operation.name not in {"measure", "barrier"})
    return {
        "qubits": ideal.num_qubits, "shots": shots,
        "counts": counts, "probabilities": probs,
        "statevector": amplitudes, "noise": float(noise),
        "gate_count": int(gate_count), "depth": int(measured.depth()),
        "qiskit_version": __import__("qiskit").__version__,
        "circuit": str(measured.draw(output="text")),
    }

def _teleportation_preparation() -> QuantumCircuit:
    qc = QuantumCircuit(3)
    qc.ry(pi / 3, 0)  # Prepare a demonstrative input state.
    qc.h(1)
    qc.cx(1, 2)
    qc.cx(0, 1)
    qc.h(0)
    return qc

def _teleportation_circuit() -> QuantumCircuit:
    qc = QuantumCircuit(3, 3)
    qc.ry(pi / 3, 0)
    qc.h(1)
    qc.cx(1, 2)
    qc.cx(0, 1)
    qc.h(0)
    qc.measure(0, 0)
    qc.measure(1, 1)
    with qc.if_test((qc.clbits[1], 1)):
        qc.x(2)
    with qc.if_test((qc.clbits[0], 1)):
        qc.z(2)
    qc.measure(2, 2)
    return qc

def _grover_circuit(n: int, target: str) -> QuantumCircuit:
    if not isinstance(n, int) or not 2 <= n <= 6:
        raise CircuitInputError("Grover preset supports 2–6 qubits")
    if not isinstance(target, str) or len(target) != n or any(bit not in "01" for bit in target):
        raise CircuitInputError("target must be a bit string matching the qubit count")
    qc = QuantumCircuit(n)
    qc.h(range(n))
    for q, bit in enumerate(reversed(target)):
        if bit == "0":
            qc.x(q)
    qc.h(n - 1)
    qc.mcx(list(range(n - 1)), n - 1)
    qc.h(n - 1)
    for q, bit in enumerate(reversed(target)):
        if bit == "0":
            qc.x(q)
    # One Grover diffusion iteration: H^n X^n phase-flip |11…1⟩ X^n H^n.
    qc.h(range(n))
    qc.x(range(n))
    qc.h(n - 1)
    qc.mcx(list(range(n - 1)), n - 1)
    qc.h(n - 1)
    qc.x(range(n))
    qc.h(range(n))
    return qc

def preset_circuit(name: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    if name == "bell":
        return {"qubits": 2, "gates": [{"gate": "h", "qubit": 0}, {"gate": "cx", "control": 0, "qubit": 1}]}
    if name == "teleportation":
        return {"qubits": 3, "gates": [
            {"gate": "h", "qubit": 1}, {"gate": "cx", "control": 1, "qubit": 2},
            {"gate": "rx", "qubit": 0, "theta": pi / 3},
            {"gate": "cx", "control": 0, "qubit": 1}, {"gate": "h", "qubit": 0},
            {"gate": "measure", "qubit": 0}, {"gate": "measure", "qubit": 1},
            {"gate": "cx", "control": 1, "qubit": 2}, {"gate": "cz", "control": 0, "qubit": 2},
            {"gate": "measure", "qubit": 2}], "algorithm": "teleportation"}
    if name == "grover":
        p = payload or {}
        n = p.get("qubits", 3)
        target = p.get("target", "101")
        circuit = _grover_circuit(n, target)
        # Full circuit operation list is also shown in the frontend workbench.
        gates = [{"gate": "h", "qubit": q} for q in range(n)]
        for q, bit in enumerate(reversed(target)):
            if bit == "0":
                gates.append({"gate": "x", "qubit": q})
        gates += [{"gate": "h", "qubit": n - 1},
                  {"gate": "mcx", "controls": list(range(n - 1)), "qubit": n - 1},
                  {"gate": "h", "qubit": n - 1}]
        for q, bit in enumerate(reversed(target)):
            if bit == "0":
                gates.append({"gate": "x", "qubit": q})
        gates += [{"gate": "h", "qubit": q} for q in range(n)]
        gates += [{"gate": "x", "qubit": q} for q in range(n)]
        gates += [{"gate": "h", "qubit": n - 1},
                  {"gate": "mcx", "controls": list(range(n - 1)), "qubit": n - 1},
                  {"gate": "h", "qubit": n - 1}]
        gates += [{"gate": "x", "qubit": q} for q in range(n)]
        gates += [{"gate": "h", "qubit": q} for q in range(n)]
        return {"qubits": n, "gates": gates, "algorithm": "grover", "target": target}
    raise CircuitInputError("unknown preset; choose bell, grover, or teleportation")
