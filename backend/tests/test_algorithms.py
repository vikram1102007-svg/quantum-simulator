from app.engine import preset_circuit, simulate


def test_grover_amplifies_marked_state():
    request = preset_circuit('grover', {'qubits': 3, 'target': '101'})
    result = simulate(request | {'shots': 1500, 'seed': 12})
    assert result['counts'].get('101', 0) > 900


def test_grover_supports_non_palindromic_target():
    request = preset_circuit('grover', {'qubits': 3, 'target': '001'})
    result = simulate(request | {'shots': 1500, 'seed': 12})
    assert result['counts'].get('001', 0) > 900


def test_teleportation_has_classical_feed_forward_and_transfers_measurement():
    request = preset_circuit('teleportation')
    assert request['algorithm'] == 'teleportation'
    result = simulate(request | {'shots': 1200, 'seed': 7})
    # The prepared input is RY(pi/3)|0>; output qubit is measured in c2.
    zero_out = sum(count for bits, count in result['counts'].items() if bits[0] == '0')
    assert 0.65 < zero_out / result['shots'] < 0.85
