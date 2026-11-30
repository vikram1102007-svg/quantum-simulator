# Qiskit Quantum Simulator API

Python backend for the Quantum Simulator frontend. Uses Qiskit to construct circuits and Qiskit Aer to simulate ideal/noisy execution.

## Setup (Windows PowerShell)

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open API docs at http://127.0.0.1:8000/docs. Health check: `GET /api/health`.

## Endpoints

- `POST /api/simulate` — circuit gate list, shots, and depolarizing noise; returns counts, ideal statevector/probabilities, gate count, depth, and circuit drawing.
- `POST /api/qasm/export` — exports a gate list as OpenQASM 2 and 3.
- `POST /api/qasm/import` — imports OpenQASM 2 or 3 into Qiskit and returns normalized exports.
- `POST /api/algorithms/bell`, `/grover`, `/teleportation` — run educational circuit presets.

Example JSON:
```json
{"qubits":2,"gates":[{"gate":"h","qubit":0},{"gate":"cx","control":0,"qubit":1}],"shots":1024,"noise":0.01,"seed":42}
```

Supported operations: H, X, Y, Z, S, T, RX, RY, RZ, CX/CNOT, CZ, SWAP, CCX and measurement. Limits: 8 qubits, 500 gates, 10,000 shots. This is a classical simulator of quantum circuits, not a connection to a physical quantum computer.

For deployment, run the API as a separate Python service and set the frontend's `VITE_QSIM_API_URL` to its public base URL. Restrict CORS origins before production use.
