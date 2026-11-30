"""FastAPI service exposing Qiskit circuit simulation."""
from __future__ import annotations

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from qiskit import qasm2, qasm3
from qiskit.qasm2 import QASM2ParseError
from qiskit.qasm3 import QASM3ImporterError

from .engine import CircuitInputError, build_circuit, preset_circuit, simulate

app = FastAPI(title="Quantum Simulator API", version="2.0.0",
              description="Qiskit and Qiskit Aer-powered quantum circuit simulator.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv("QSIM_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origin.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

class SimulationRequest(BaseModel):
    qubits: int = Field(default=2, ge=1, le=8)
    gates: list[dict] = Field(default_factory=list, max_length=500)
    shots: int = Field(default=1024, ge=1, le=10000)
    noise: float = Field(default=0, ge=0, le=0.2)
    seed: int = Field(default=42, ge=0, le=2**32-1)
    algorithm: str | None = Field(default=None, pattern="^(grover|teleportation)$")
    target: str | None = Field(default=None, max_length=6)

class QasmRequest(BaseModel):
    qasm: str = Field(min_length=1, max_length=100000)

@app.get("/api/health")
def health():
    import qiskit
    return {"status": "ok", "engine": "Qiskit Aer", "qiskit_version": qiskit.__version__}

@app.post("/api/simulate")
def run_simulation(request: SimulationRequest):
    try:
        return simulate(request.model_dump())
    except CircuitInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Simulation failed: {exc}") from exc

def _circuit_to_gates(circuit):
    """Convert the common OpenQASM gate subset to the frontend's gate schema."""
    gates = []
    supported = {"h", "x", "y", "z", "s", "t", "rx", "ry", "rz", "cx", "cz", "swap", "ccx", "measure"}
    for instruction in circuit.data:
        name = instruction.operation.name.lower()
        if name not in supported:
            continue
        qubits = [circuit.find_bit(bit).index for bit in instruction.qubits]
        if name in {"cx", "cz", "swap"}:
            gates.append({"gate": name, "control": qubits[0], "qubit": qubits[1]})
        elif name == "ccx":
            gates.append({"gate": name, "control1": qubits[0], "control2": qubits[1], "qubit": qubits[2]})
        elif name in {"rx", "ry", "rz"}:
            gates.append({"gate": name, "qubit": qubits[0], "theta": float(instruction.operation.params[0])})
        else:
            gates.append({"gate": name, "qubit": qubits[0]})
    return gates

@app.post("/api/qasm/import")
def import_qasm(request: QasmRequest):
    try:
        text = request.qasm.strip()
        if "OPENQASM 3" in text:
            circuit = qasm3.loads(text)
        else:
            circuit = qasm2.loads(text)
        if circuit.num_qubits > 8:
            raise CircuitInputError("QASM import is limited to 8 qubits")
        return {"qubits": circuit.num_qubits, "qasm2": qasm2.dumps(circuit),
                "qasm3": qasm3.dumps(circuit), "circuit": circuit.draw(output="text").to_string(), "gates": _circuit_to_gates(circuit)}
    except (CircuitInputError, QASM2ParseError, QASM3ImporterError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid or unsupported QASM: {exc}") from exc

@app.post("/api/qasm/export")
def export_qasm(request: SimulationRequest):
    try:
        circuit = build_circuit(request.model_dump(), measurements=False)
        return {"qasm2": qasm2.dumps(circuit), "qasm3": qasm3.dumps(circuit)}
    except CircuitInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

@app.post("/api/algorithms/{name}")
def run_preset(name: str, options: dict | None = None):
    try:
        circuit = preset_circuit(name.lower(), options or {})
        return {"algorithm": name.lower(), "request": circuit, "result": simulate(circuit | {"shots": (options or {}).get("shots", 2048), "noise": (options or {}).get("noise", 0)})}
    except CircuitInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Algorithm failed: {exc}") from exc
