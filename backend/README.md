# Qiskit Quantum Simulator API

Python backend for the Quantum Simulator frontend. Qiskit constructs circuits and Qiskit Aer runs ideal or noisy classical simulations.

## Run locally (Windows PowerShell)

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open interactive API docs at http://127.0.0.1:8000/docs. Health check: `GET /api/health`.

In a second terminal, run the Vite frontend:

```powershell
npm install
$env:VITE_QSIM_API_URL='http://127.0.0.1:8000'
npm run dev
```

## API

- `POST /api/simulate` — gate list, shots, and depolarizing noise; returns counts, statevector amplitudes/probabilities, circuit drawing, gate count, and depth.
- `POST /api/qasm/export` — exports a gate list as OpenQASM 2 and 3.
- `POST /api/qasm/import` — parses OpenQASM 2 or 3 with Qiskit and returns normalized QASM plus circuit information.
- `POST /api/algorithms/bell`, `/grover`, `/teleportation` — educational circuit presets. Grover supports 2–6 qubits; teleportation includes classical feed-forward.

Example request:

```json
{"qubits":2,"gates":[{"gate":"h","qubit":0},{"gate":"cx","control":0,"qubit":1}],"shots":1024,"noise":0.01,"seed":42}
```

Supported gates: H, X, Y, Z, S, T, RX, RY, RZ, CX/CNOT, CZ, SWAP, CCX and measurement. Limits: 8 qubits, 500 gate operations, and 10,000 shots. Noise is a configurable depolarizing channel. The statevector/probability panel is ideal-state analysis; noisy measurement counts come from Aer.

Configure `QSIM_ALLOWED_ORIGINS` as a comma-separated list of frontend origins before deployment. This project simulates quantum circuits on classical hardware; it does not submit jobs to a physical quantum processor.
