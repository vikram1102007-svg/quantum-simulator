# Quantum Simulator — Quantum Learning Lab

An interactive quantum circuit workbench with a React + TypeScript frontend and a Python backend powered by **Qiskit** and **Qiskit Aer**.

## Before the Qiskit upgrade

The repository was an interactive browser-based quantum learning/simulator project with a frontend gate experience and quantum visualization. Its initial README described a two-qubit simulator. The repository also had a Vite/React package configuration, but the tracked tree did not include the expected `src/` application entry files, so a reproducible frontend entry point has now been added.

## After the upgrade

- Qiskit-based circuit construction and Qiskit Aer shot simulation
- Circuit composer for 1–8 qubits and common single-/multi-qubit gates
- Measurement histogram and ideal statevector/probability analysis
- Gate count, circuit depth, and text circuit diagram
- Configurable depolarizing noise for noisy measurement experiments
- OpenQASM 2 and OpenQASM 3 export and Qiskit import/validation
- Educational Bell-state, Grover-search (2–6 qubits), and teleportation presets
- FastAPI REST API and interactive Swagger docs
- Backend pytest checks and GitHub Actions workflow

## Run the project

### 1. Start Qiskit backend

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Start frontend in another terminal

```powershell
npm install
$env:VITE_QSIM_API_URL='http://127.0.0.1:8000'
npm run dev
```

Open the Vite URL shown in the terminal. API docs: http://127.0.0.1:8000/docs.

More backend setup, endpoint descriptions, and request examples are in [`backend/README.md`](backend/README.md).

## Important

This is a classical simulation of quantum circuits. Qiskit Aer runs the circuit on your computer/server; the project does not currently submit jobs to a real quantum processor. No backend or frontend build was executed in this GitHub-only update session, so run the commands above and check the GitHub Actions backend workflow before deploying.

## Tech stack

React · TypeScript · Vite · Qiskit · Qiskit Aer · FastAPI · OpenQASM 2/3
