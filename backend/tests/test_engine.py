from app.engine import CircuitInputError, build_circuit, simulate

def test_bell_state_counts_and_state():
    payload = {"qubits": 2, "gates": [{"gate": "h", "qubit": 0}, {"gate": "cx", "control": 0, "qubit": 1}], "shots": 1000, "seed": 5}
    result = simulate(payload)
    assert result["counts"].keys() <= {"00", "11"}
    assert abs(result["probabilities"]["00"] - 0.5) < 1e-6
    assert abs(result["probabilities"]["11"] - 0.5) < 1e-6
    assert result["gate_count"] == 2

def test_single_qubit_x():
    result = simulate({"qubits": 1, "gates": [{"gate": "x", "qubit": 0}], "shots": 100})
    assert result["counts"] == {"1": 100}

def test_invalid_qubit_rejected():
    try:
        build_circuit({"qubits": 2, "gates": [{"gate": "h", "qubit": 2}]})
    except CircuitInputError:
        pass
    else:
        raise AssertionError("invalid qubit should be rejected")

def test_noise_is_returned():
    result = simulate({"qubits": 1, "gates": [{"gate": "x", "qubit": 0}], "shots": 100, "noise": 0.02})
    assert result["noise"] == 0.02
