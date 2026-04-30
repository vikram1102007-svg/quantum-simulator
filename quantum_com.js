/* ============================================
   Quantum Learning Lab - Enhanced JavaScript
   ============================================ */

// ============================================================
//   GLOBAL CONFIGURATION & STATE
// ============================================================

const QuantumSimulator = {
    // Configuration
    nQubits: 1,
    state: [],
    
    // Gate sequence storage
    currentSequence: [],
    stateHistory: [],
    
    // Score tracking
    score: 0,
    streak: 0,
    bestScore: parseInt(localStorage.getItem('quantumBestScore')) || 0,
    
    // Challenge
    challengeAnswer: null,
    challengeHintText: '',
    
    // Theme
    isDarkMode: true,
    
    // Animation queue
    animationQueue: [],
    
    // Initialize
    init() {
        this.initState();
        this.setupEventListeners();
        this.updateUI();
        this.log('⚛️ Quantum Lab ready! Press ? for shortcuts.');
        this.renderSequence();
        this.updateScoreBoard();
        
        // Check for saved theme preference
        const savedTheme = localStorage.getItem('quantumTheme');
        if (savedTheme === 'light') {
            this.toggleTheme();
        }
    },
    
    // Initialize quantum state
    initState() {
        if (this.nQubits === 1) {
            this.state = [
                { re: 1, im: 0 },
                { re: 0, im: 0 }
            ];
        } else {
            this.state = [
                { re: 1, im: 0 },
                { re: 0, im: 0 },
                { re: 0, im: 0 },
                { re: 0, im: 0 }
            ];
        }
        this.stateHistory = [JSON.parse(JSON.stringify(this.state))];
    },
    
    // Setup all event listeners
    setupEventListeners() {
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        
        // Theme toggle button
        const themeBtn = document.getElementById('themeToggle');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => this.toggleTheme());
        }
    },
    
    // Handle keyboard input
    handleKeyboard(e) {
        if (e.target.tagName === 'INPUT') return;
        
        const key = e.key.toUpperCase();
        
        // Gate shortcuts
        const gateMap = {
            'H': 'h', 'X': 'x', 'Y': 'y', 'Z': 'z', 'S': 's', 'T': 't'
        };
        
        if (gateMap[key]) {
            e.preventDefault();
            this.applySingleGate(gateMap[key]);
        }
        else if (key === 'C' && this.nQubits === 2) {
            e.preventDefault();
            this.applyTwoQubitGate('cx01');
        }
        else if (key === 'R') {
            e.preventDefault();
            this.resetQubits();
        }
        else if (key === 'M') {
            e.preventDefault();
            this.nQubits === 1 ? this.measureQubit(0) : this.measureBoth();
        }
        else if (key === ' ') {
            e.preventDefault();
            this.runSequence();
        }
        else if (key === '0') {
            e.preventDefault();
            document.querySelector('input[name="targetQubit"][value="0"]').checked = true;
        }
        else if (key === '1' && this.nQubits === 2) {
            e.preventDefault();
            document.querySelector('input[name="targetQubit"][value="1"]').checked = true;
        }
        else if (key === '?') {
            e.preventDefault();
            this.toggleHelp();
        }
        else if (e.key === 'F1') {
            e.preventDefault();
            this.toggleHelp();
        }
        else if (e.ctrlKey && key === '1') {
            e.preventDefault();
            this.setQubitCount(1);
        }
        else if (e.ctrlKey && key === '2') {
            e.preventDefault();
            this.setQubitCount(2);
        }
        else if (e.ctrlKey && key === 'Z') {
            e.preventDefault();
            this.undoGate();
        }
    }
};

// ============================================================
//   COMPLEX NUMBER OPERATIONS
// ============================================================

function complexAdd(c1, c2) {
    return { re: c1.re + c2.re, im: c1.im + c2.im };
}

function complexSub(c1, c2) {
    return { re: c1.re - c2.re, im: c1.im - c2.im };
}

function complexMul(c1, c2) {
    return { re: c1.re * c2.re - c1.im * c2.im, im: c1.re * c2.im + c1.im * c2.re };
}

function complexScale(c, scalar) {
    return { re: c.re * scalar, im: c.im * scalar };
}

function norm2(c) {
    return c.re * c.re + c.im * c.im;
}

function normalizeState() {
    let norm = Math.sqrt(QuantumSimulator.state.reduce((sum, amp) => sum + norm2(amp), 0));
    if (norm === 0) norm = 1;
    QuantumSimulator.state = QuantumSimulator.state.map(amp => ({
        re: amp.re / norm,
        im: amp.im / norm
    }));
}

// ============================================================
//   QUBIT PROBABILITIES & PHASE
// ============================================================

function getQubitProbabilities(qubitIdx) {
    if (QuantumSimulator.nQubits === 1) {
        let p0 = norm2(QuantumSimulator.state[0]);
        let p1 = norm2(QuantumSimulator.state[1]);
        return [p0, p1];
    } else {
        let p0 = 0, p1 = 0;
        if (qubitIdx === 0) {
            p0 = norm2(QuantumSimulator.state[0]) + norm2(QuantumSimulator.state[1]);
            p1 = norm2(QuantumSimulator.state[2]) + norm2(QuantumSimulator.state[3]);
        } else {
            p0 = norm2(QuantumSimulator.state[0]) + norm2(QuantumSimulator.state[2]);
            p1 = norm2(QuantumSimulator.state[1]) + norm2(QuantumSimulator.state[3]);
        }
        return [p0, p1];
    }
}

function getQubitPhase(qubitIdx) {
    if (QuantumSimulator.nQubits === 1) {
        return Math.atan2(QuantumSimulator.state[1].im, QuantumSimulator.state[1].re) -
               Math.atan2(QuantumSimulator.state[0].im, QuantumSimulator.state[0].re);
    } else {
        let rho01 = { re: 0, im: 0 };
        if (qubitIdx === 0) {
            rho01 = complexMul(QuantumSimulator.state[0], { re: QuantumSimulator.state[2].re, im: -QuantumSimulator.state[2].im });
            rho01 = complexAdd(rho01, complexMul(QuantumSimulator.state[1], { re: QuantumSimulator.state[3].re, im: -QuantumSimulator.state[3].im }));
        } else {
            rho01 = complexMul(QuantumSimulator.state[0], { re: QuantumSimulator.state[1].re, im: -QuantumSimulator.state[1].im });
            rho01 = complexAdd(rho01, complexMul(QuantumSimulator.state[2], { re: QuantumSimulator.state[3].re, im: -QuantumSimulator.state[3].im }));
        }
        return Math.atan2(rho01.im, rho01.re);
    }
}

function calculateEntanglement() {
    if (QuantumSimulator.nQubits !== 2) return 0;
    
    const a00 = QuantumSimulator.state[0];
    const a01 = QuantumSimulator.state[1];
    const a10 = QuantumSimulator.state[2];
    const a11 = QuantumSimulator.state[3];
    
    const term1 = complexMul(a00, a11);
    const term2 = complexMul(a01, a10);
    const diff = complexSub(term1, term2);
    const concurrence = 2 * Math.abs(Math.sqrt(norm2(diff)));
    
    return Math.min(concurrence, 1.0);
}

// ============================================================
//   UI UPDATE FUNCTIONS
// ============================================================

function updateUI() {
    const sim = QuantumSimulator;
    
    if (sim.nQubits === 1) {
        document.getElementById('bloch1Div').style.display = 'none';
        document.getElementById('stateVectorGrid').style.display = 'none';
        document.getElementById('targetQubit1Label').style.display = 'none';
        document.getElementById('measureQ1Btn').style.display = 'none';
        document.getElementById('statQ1Div').style.display = 'none';
        document.getElementById('activeQubitBadge').innerText = '1‑qubit mode';
        document.getElementById('entanglementInfo').style.display = 'none';

        let [p0, p1] = getQubitProbabilities(0);
        document.getElementById('probQ0').innerHTML = `|0⟩: ${Math.round(p0*100)}% |1⟩: ${Math.round(p1*100)}%`;
        document.getElementById('bar0Q0').style.width = (p0*100)+'%';
        document.getElementById('bar1Q0').style.width = (p1*100)+'%';

        let phase = getQubitPhase(0);
        let phaseDeg = ((phase * 180 / Math.PI) + 360) % 360;
        const canvas0 = document.getElementById('blochCanvas0');
        const ctx0 = canvas0.getContext('2d');
        drawBlochSphere(ctx0, p0, p1, phaseDeg, canvas0.width/2, canvas0.height/2, 80);

        let mag0 = Math.sqrt(p0).toFixed(3);
        let mag1 = Math.sqrt(p1).toFixed(3);
        document.getElementById('stateMath').innerHTML = 
            `|ψ⟩ = ${formatComplex(sim.state[0])}|0⟩ + ${formatComplex(sim.state[1])}|1⟩`;
    } else {
        document.getElementById('bloch1Div').style.display = 'block';
        document.getElementById('stateVectorGrid').style.display = 'grid';
        document.getElementById('targetQubit1Label').style.display = 'inline';
        document.getElementById('measureQ1Btn').style.display = 'inline';
        document.getElementById('statQ1Div').style.display = 'block';
        document.getElementById('activeQubitBadge').innerText = '2‑qubit mode';
        document.getElementById('entanglementInfo').style.display = 'block';

        // Qubit 0
        let [p0q0, p1q0] = getQubitProbabilities(0);
        document.getElementById('probQ0').innerHTML = `|0⟩: ${Math.round(p0q0*100)}% |1⟩: ${Math.round(p1q0*100)}%`;
        document.getElementById('bar0Q0').style.width = (p0q0*100)+'%';
        document.getElementById('bar1Q0').style.width = (p1q0*100)+'%';
        let phase0 = getQubitPhase(0);
        let phaseDeg0 = ((phase0 * 180 / Math.PI) + 360) % 360;
        const canvas0 = document.getElementById('blochCanvas0');
        const ctx0 = canvas0.getContext('2d');
        drawBlochSphere(ctx0, p0q0, p1q0, phaseDeg0, canvas0.width/2, canvas0.height/2, 80);

        // Qubit 1
        let [p0q1, p1q1] = getQubitProbabilities(1);
        document.getElementById('probQ1').innerHTML = `|0⟩: ${Math.round(p0q1*100)}% |1⟩: ${Math.round(p1q1*100)}%`;
        document.getElementById('bar0Q1').style.width = (p0q1*100)+'%';
        document.getElementById('bar1Q1').style.width = (p1q1*100)+'%';
        let phase1 = getQubitPhase(1);
        let phaseDeg1 = ((phase1 * 180 / Math.PI) + 360) % 360;
        const canvas1 = document.getElementById('blochCanvas1');
        const ctx1 = canvas1.getContext('2d');
        drawBlochSphere(ctx1, p0q1, p1q1, phaseDeg1, canvas1.width/2, canvas1.height/2, 80);

        // Amplitudes
        document.getElementById('amp00').innerText = formatComplex(sim.state[0]);
        document.getElementById('amp01').innerText = formatComplex(sim.state[1]);
        document.getElementById('amp10').innerText = formatComplex(sim.state[2]);
        document.getElementById('amp11').innerText = formatComplex(sim.state[3]);

        // State vector
        let s = '';
        for (let i = 0; i < 4; i++) {
            let mag = Math.sqrt(norm2(sim.state[i]));
            if (mag > 0.001) {
                s += `${formatComplex(sim.state[i])}|${i.toString(2).padStart(2,'0')}⟩ `;
            }
        }
        document.getElementById('stateMath').innerHTML = `|ψ⟩ = ${s || '0'}`;
        
        // Entanglement
        const entanglement = calculateEntanglement();
        document.getElementById('entanglementValue').innerText = entanglement.toFixed(3);
    }
}

// ============================================================
//   BLOCH SPHERE VISUALIZATION
// ============================================================

function drawBlochSphere(ctx, prob0, prob1, phaseDeg, cx, cy, R) {
    ctx.clearRect(0, 0, cx*2, cy*2);
    
    // Draw sphere outline
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, 2*Math.PI);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw axes
    ctx.beginPath();
    ctx.moveTo(cx, cy-R-3); ctx.lineTo(cx, cy+R+3);
    ctx.moveTo(cx-R-3, cy); ctx.lineTo(cx+R+3, cy);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.fillText('|0⟩', cx-15, cy-R-6);
    ctx.fillText('|1⟩', cx-15, cy+R+16);
    ctx.fillText('+X', cx+R+6, cy-4);
    ctx.fillText('-X', cx-R-28, cy-4);

    // Calculate state vector position
    const theta = 2 * Math.acos(Math.sqrt(prob0));
    const phi = phaseDeg * Math.PI / 180;
    const x = R * Math.sin(theta) * Math.cos(phi);
    const y = R * Math.sin(theta) * Math.sin(phi);
    const z = R * Math.cos(theta);

    const canvasX = cx + x;
    const canvasY = cy - z;
    const diagShift = y * 0.25;
    const finalX = canvasX + diagShift;
    const finalY = canvasY - diagShift;

    // Draw state vector line
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(finalX, finalY);
    ctx.strokeStyle = `hsl(${phaseDeg}, 80%, 60%)`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw state point
    ctx.beginPath();
    ctx.arc(finalX, finalY, 6, 0, 2*Math.PI);
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
}

function formatComplex(c) {
    const re = c.re.toFixed(3);
    const im = Math.abs(c.im).toFixed(3);
    const sign = c.im >= 0 ? '+' : '-';
    if (Math.abs(c.im) < 0.001) return re;
    return `${re}${sign}${im}i`;
}

// ============================================================
//   GATE OPERATIONS
// ============================================================

function applySingleGate(gate) {
    // Save state for undo
    QuantumSimulator.stateHistory.push(JSON.parse(JSON.stringify(QuantumSimulator.state)));
    
    let target = parseInt(document.querySelector('input[name="targetQubit"]:checked').value);
    if (QuantumSimulator.nQubits === 1) target = 0;

    let newState = new Array(QuantumSimulator.state.length).fill(null).map(() => ({ re: 0, im: 0 }));

    if (QuantumSimulator.nQubits === 1) {
        for (let i = 0; i < 2; i++) {
            for (let j = 0; j < 2; j++) {
                let m = getSingleGateMatrix(gate, i, j);
                if (m.re !== 0 || m.im !== 0) {
                    newState[i] = complexAdd(newState[i], complexMul(QuantumSimulator.state[j], m));
                }
            }
        }
    } else {
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                let m = { re: 0, im: 0 };
                if (target === 0) {
                    let rowBits = [(row >> 1) & 1, row & 1];
                    let colBits = [(col >> 1) & 1, col & 1];
                    if (rowBits[1] === colBits[1]) {
                        m = getSingleGateMatrix(gate, rowBits[0], colBits[0]);
                    }
                } else {
                    let rowBits = [(row >> 1) & 1, row & 1];
                    let colBits = [(col >> 1) & 1, col & 1];
                    if (rowBits[0] === colBits[0]) {
                        m = getSingleGateMatrix(gate, rowBits[1], colBits[1]);
                    }
                }
                if (m.re !== 0 || m.im !== 0) {
                    newState[row] = complexAdd(newState[row], complexMul(QuantumSimulator.state[col], m));
                }
            }
        }
    }

    QuantumSimulator.state = newState;
    normalizeState();
    log(`Applied ${gate.toUpperCase()} to qubit ${target}`);
    updateUI();
}

function getSingleGateMatrix(gate, row, col) {
    const sqrt2 = 1/Math.sqrt(2);
    const gates = {
        'h': [[sqrt2, sqrt2], [sqrt2, -sqrt2]],
        'x': [[0, 1], [1, 0]],
        'y': [[0, -i], [i, 0]],
        'z': [[1, 0], [0, -1]],
        's': [[1, 0], [0, i]],
        'sdg': [[1, 0], [0, -i]],
        't': [[1, 0], [0, Math.cos(Math.PI/4) + i * Math.sin(Math.PI/4)]]
    };
    
    // Simple gate matrix lookup
    if (gate === 'h') {
        if (row === 0 && col === 0) return { re: sqrt2, im: 0 };
        if (row === 0 && col === 1) return { re: sqrt2, im: 0 };
        if (row === 1 && col === 0) return { re: sqrt2, im: 0 };
        if (row === 1 && col === 1) return { re: -sqrt2, im: 0 };
    }
    if (gate === 'x') {
        if (row === 0 && col === 1) return { re: 1, im: 0 };
        if (row === 1 && col === 0) return { re: 1, im: 0 };
    }
    if (gate === 'y') {
        if (row === 0 && col === 1) return { re: 0, im: -1 };
        if (row === 1 && col === 0) return { re: 0, im: 1 };
    }
    if (gate === 'z') {
        if (row === 0 && col === 0) return { re: 1, im: 0 };
        if (row === 1 && col === 1) return { re: -1, im: 0 };
    }
    if (gate === 's') {
        if (row === 0 && col === 0) return { re: 1, im: 0 };
        if (row === 1 && col === 1) return { re: 0, im: 1 };
    }
    if (gate === 'sdg') {
        if (row === 0 && col === 0) return { re: 1, im: 0 };
        if (row === 1 && col === 1) return { re: 0, im: -1 };
    }
    if (gate === 't') {
        if (row === 0 && col === 0) return { re: 1, im: 0 };
        if (row === 1 && col === 1) return { re: Math.cos(Math.PI/4), im: Math.sin(Math.PI/4) };
    }
    return { re: 0, im: 0 };
}

function applyTwoQubitGate(gateType) {
    if (QuantumSimulator.nQubits !== 2) {
        log('⚠️ Two‑qubit gates require 2‑qubit mode.');
        return;
    }
    
    QuantumSimulator.stateHistory.push(JSON.parse(JSON.stringify(QuantumSimulator.state)));
    
    let newState = new Array(4).fill(null).map(() => ({ re: 0, im: 0 }));

    if (gateType === 'cx01') {
        for (let col = 0; col < 4; col++) {
            let control = (col >> 1) & 1;
            let target = col & 1;
            let row;
            if (control === 0) {
                row = col;
            } else {
                let newTarget = target ^ 1;
                row = (control << 1) | newTarget;
            }
            newState[row] = complexAdd(newState[row], QuantumSimulator.state[col]);
        }
    } else if (gateType === 'cx10') {
        for (let col = 0; col < 4; col++) {
            let q1 = col & 1;
            let q0 = (col >> 1) & 1;
            if (q1 === 0) {
                newState[col] = complexAdd(newState[col], QuantumSimulator.state[col]);
            } else {
                let newQ0 = q0 ^ 1;
                let row = (newQ0 << 1) | q1;
                newState[row] = complexAdd(newState[row], QuantumSimulator.state[col]);
            }
        }
    } else if (gateType === 'cz') {
        for (let col = 0; col < 4; col++) {
            if (col === 3) {
                newState[col] = complexSub(newState[col], QuantumSimulator.state[col]);
            } else {
                newState[col] = complexAdd(newState[col], QuantumSimulator.state[col]);
            }
        }
    } else if (gateType === 'swap') {
        newState[0] = complexAdd(newState[0], QuantumSimulator.state[0]);
        newState[3] = complexAdd(newState[3], QuantumSimulator.state[3]);
        newState[1] = complexAdd(newState[1], QuantumSimulator.state[2]);
        newState[2] = complexAdd(newState[2], QuantumSimulator.state[1]);
    } else if (gateType === 'bell') {
        resetQubits();
        applySingleGate('h');
        applyTwoQubitGate('cx01');
        log('Created Bell state |Φ⁺⟩');
        updateUI();
        return;
    }

    QuantumSimulator.state = newState;
    normalizeState();
    log(`Applied ${gateType}`);
    updateUI();
}

// ============================================================
//   MEASUREMENT FUNCTIONS
// ============================================================

function measureQubit(qubitIdx) {
    if (QuantumSimulator.nQubits === 1) qubitIdx = 0;
    let [p0, p1] = getQubitProbabilities(qubitIdx);
    let rand = Math.random();
    let outcome = rand < p0 ? 0 : 1;

    let newState = QuantumSimulator.state.map(() => ({ re: 0, im: 0 }));
    if (QuantumSimulator.nQubits === 1) {
        if (outcome === 0) newState[0] = { re: 1, im: 0 };
        else newState[1] = { re: 1, im: 0 };
    } else {
        for (let i = 0; i < 4; i++) {
            let bit = (qubitIdx === 0) ? ((i >> 1) & 1) : (i & 1);
            if (bit === outcome) {
                newState[i] = { re: QuantumSimulator.state[i].re, im: QuantumSimulator.state[i].im };
            }
        }
    }
    QuantumSimulator.state = newState;
    normalizeState();
    document.getElementById('measureResult').innerHTML = `|${outcome}⟩ on q${qubitIdx}`;
    log(`Measured qubit ${qubitIdx} → |${outcome}⟩`);
    updateUI();
}

function measureBoth() {
    if (QuantumSimulator.nQubits !== 2) { log('Only 2 qubits support both measurement.'); return; }
    let r = Math.random();
    let cumulative = 0;
    let outcomeIdx = 0;
    for (let i = 0; i < 4; i++) {
        cumulative += norm2(QuantumSimulator.state[i]);
        if (r < cumulative) { outcomeIdx = i; break; }
    }
    let newState = new Array(4).fill(null).map(() => ({ re: 0, im: 0 }));
    newState[outcomeIdx] = { re: 1, im: 0 };
    QuantumSimulator.state = newState;
    let bits = outcomeIdx.toString(2).padStart(2,'0');
    document.getElementById('measureResult').innerHTML = `|${bits}⟩`;
    log(`Measured both → |${bits}⟩`);
    updateUI();
}

function measureStats() {
    let shots = 1000;
    let counts0 = [0,0];
    let counts1 = [0,0];
    for (let i=0; i<shots; i++) {
        let r = Math.random();
        let cum = 0;
        let idx = 0;
        for (let j=0; j<QuantumSimulator.state.length; j++) {
            cum += norm2(QuantumSimulator.state[j]);
            if (r < cum) { idx = j; break; }
        }
        if (QuantumSimulator.nQubits === 1) {
            if (idx === 0) counts0[0]++; else counts0[1]++;
        } else {
            let bits = idx.toString(2).padStart(2,'0');
            if (bits[1] === '0') counts0[0]++; else counts0[1]++;
            if (bits[0] === '0') counts1[0]++; else counts1[1]++;
        }
    }
    if (QuantumSimulator.nQubits === 1) {
        document.getElementById('statBar0Q0').style.width = (counts0[0]/shots*100)+'%';
        document.getElementById('statBar1Q0').style.width = (counts0[1]/shots*100)+'%';
        document.getElementById('statsText').innerHTML = `Q0: |0⟩=${counts0[0]}, |1⟩=${counts0[1]}`;
    } else {
        document.getElementById('statBar0Q0').style.width = (counts0[0]/shots*100)+'%';
        document.getElementById('statBar1Q0').style.width = (counts0[1]/shots*100)+'%';
        document.getElementById('statBar0Q1').style.width = (counts1[0]/shots*100)+'%';
        document.getElementById('statBar1Q1').style.width = (counts1[1]/shots*100)+'%';
        document.getElementById('statsText').innerHTML = `Q0: ${counts0[0]}/${counts0[1]}  Q1: ${counts1[0]}/${counts1[1]}`;
    }
    document.getElementById('statsBars').style.display = 'block';
    log(`Statistics (${shots} shots)`);
}

// ============================================================
//   PRESET STATES
// ============================================================

function resetQubits() {
    QuantumSimulator.initState();
    document.getElementById('measureResult').innerHTML = '';
    document.getElementById('statsBars').style.display = 'none';
    log('Reset to |0⟩ (or |00⟩)');
    updateUI();
}

function setQubitCount(n) {
    QuantumSimulator.nQubits = n;
    QuantumSimulator.initState();
    document.getElementById('set1Qubit').style.background = n===1 ? 'var(--accent)' : 'linear-gradient(145deg, #1e3a5f, #0f2a40)';
    document.getElementById('set1Qubit').style.color = n===1 ? 'black' : 'white';
    document.getElementById('set2Qubit').style.background = n===2 ? 'var(--accent)' : 'linear-gradient(145deg, #1e3a5f, #0f2a40)';
    document.getElementById('set2Qubit').style.color = n===2 ? 'black' : 'white';
    updateUI();
    log(`Switched to ${n}-qubit mode`);
}

function presetBellPhiPlus() { 
    if(QuantumSimulator.nQubits===2) { 
        resetQubits(); 
        applySingleGate('h'); 
        applyTwoQubitGate('cx01'); 
    } 
}

function presetBellPsiPlus() { 
    if(QuantumSimulator.nQubits===2) { 
        resetQubits(); 
        applySingleGate('x');
        document.querySelector('input[name="targetQubit"][value="1"]').checked = true;
        applySingleGate('x');
        document.querySelector('input[name="targetQubit"][value="0"]').checked = true;
        applySingleGate('h'); 
        applyTwoQubitGate('cx01'); 
    } 
}

function presetGHZ() { 
    if(QuantumSimulator.nQubits===2) { 
        resetQubits(); 
        applySingleGate('h'); 
        applyTwoQubitGate('cx01'); 
    } 
}

function presetPlusPlus() { 
    if(QuantumSimulator.nQubits===2) { 
        resetQubits(); 
        applySingleGate('h');
        document.querySelector('input[name="targetQubit"][value="1"]').checked = true;
        applySingleGate('h'); 
        document.querySelector('input[name="targetQubit"][value="0"]').checked = true;
    } 
}

// ============================================================
//   GATE SEQUENCER
// ============================================================

function addToSequence(gate) { 
    QuantumSimulator.currentSequence.push(gate); 
    renderSequence(); 
}

function clearSequence() { 
    QuantumSimulator.currentSequence = []; 
    renderSequence(); 
}

function renderSequence() {
    let div = document.getElementById('gateSequence');
    div.innerHTML = '';
    QuantumSimulator.currentSequence.forEach((g,i) => {
        let span = document.createElement('span');
        span.className = 'seq-item';
        span.innerText = g.toUpperCase();
        div.appendChild(span);
    });
    if (QuantumSimulator.currentSequence.length===0) div.innerHTML = '<span style="color:#64748b;">— no gates added —</span>';
}

function runSequence() {
    for (let gate of QuantumSimulator.currentSequence) {
        if (gate === 'cx') applyTwoQubitGate('cx01');
        else if (gate === 'swap') applyTwoQubitGate('swap');
        else applySingleGate(gate);
    }
    log(`Executed sequence: ${QuantumSimulator.currentSequence.join(' → ')}`);
}

let stepIndex = 0;
function stepSequence() {
    if (stepIndex >= QuantumSimulator.currentSequence.length) { 
        stepIndex = 0; 
        log('Sequence finished'); 
        return; 
    }
    let gate = QuantumSimulator.currentSequence[stepIndex++];
    if (gate === 'cx') applyTwoQubitGate('cx01');
    else if (gate === 'swap') applyTwoQubitGate('swap');
    else applySingleGate(gate);
}

// ============================================================
//   UNDO FUNCTIONALITY
// ============================================================

function undoGate() {
    if (QuantumSimulator.stateHistory.length > 1) {
        QuantumSimulator.stateHistory.pop();
        QuantumSimulator.state = JSON.parse(JSON.stringify(QuantumSimulator.stateHistory[QuantumSimulator.stateHistory.length - 1]));
        log('Undid last operation');
        updateUI();
    } else {
        log('Nothing to undo');
    }
}

// ============================================================
//   EXPORT/IMPORT
// ============================================================

function exportCircuit() {
    const data = {
        nQubits: QuantumSimulator.nQubits,
        sequence: QuantumSimulator.currentSequence,
        timestamp: new Date().toISOString()
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quantum_circuit_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    log('Circuit exported successfully');
}

function importCircuit(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data.nQubits && data.sequence) {
                setQubitCount(data.nQubits);
                QuantumSimulator.currentSequence = data.sequence;
                renderSequence();
                log(`Circuit imported: ${data.sequence.length} gates`);
            } else {
                log('⚠️ Invalid circuit file format');
            }
        } catch (err) {
            log('⚠️ Error reading circuit file');
        }
    };
    reader.readAsText(file);
}

// ============================================================
//   CHALLENGE SYSTEM
// ============================================================

function generateTwoQubitChallenge() {
    if (QuantumSimulator.nQubits !== 2) { 
        log('Switch to 2‑qubit mode for challenges.'); 
        return; 
    }
    
    let circuits = [
        { 
            seq: ['h','cx'], 
            ans: 'bell', 
            desc: 'H on q0, then CNOT 0→1',
            hint: 'This creates the famous Bell state! H puts q0 in superposition, then CNOT entangles them.'
        },
        { 
            seq: ['h','x','cx'], 
            ans: 'bell', 
            desc: 'H, X on both, then CNOT',
            hint: 'X flips both qubits, but the result is still a Bell state.'
        },
        { 
            seq: ['x','x'], 
            ans: '11', 
            desc: 'X on both qubits',
            hint: 'X is the NOT gate. Two X gates flip both qubits from |0⟩ to |1⟩.'
        },
        { 
            seq: ['h','h'], 
            ans: '00', 
            desc: 'H on both qubits',
            hint: 'Both qubits are in equal superposition |+⟩. No entanglement!'
        },
        { 
            seq: ['h'], 
            ans: '00', 
            desc: 'H on q0 only',
            hint: 'Q0 is in superposition, Q1 stays |0⟩. They\'re not entangled.'
        }
    ];
    
    let pick = circuits[Math.floor(Math.random() * circuits.length)];
    resetQubits();
    
    for (let g of pick.seq) {
        if (g === 'cx') applyTwoQubitGate('cx01');
        else if (g === 'x' && pick.seq.filter(x => x === 'x').length === 2) {
            applySingleGate('x');
            document.querySelector('input[name="targetQubit"][value="1"]').checked = true;
            applySingleGate('x');
            document.querySelector('input[name="targetQubit"][value="0"]').checked = true;
        } else if (g === 'h' && pick.seq.filter(x => x === 'h').length === 2 && pick.seq.indexOf('cx') === -1) {
            applySingleGate('h');
            document.querySelector('input[name="targetQubit"][value="1"]').checked = true;
            applySingleGate('h');
            document.querySelector('input[name="targetQubit"][value="0"]').checked = true;
        } else {
            applySingleGate(g);
        }
    }
    
    QuantumSimulator.challengeAnswer = pick.ans;
    QuantumSimulator.challengeHintText = pick.hint;
    document.getElementById('challengeDesc').innerHTML = 
        `Starting from |00⟩, apply: <strong style="color:var(--accent);">${pick.desc}</strong><br>What is the final state?`;
    document.getElementById('challengeFeedback').innerHTML = '';
    document.getElementById('challengeHint').innerHTML = '';
}

function hintChallenge() {
    if (QuantumSimulator.challengeHintText) {
        document.getElementById('challengeHint').innerHTML = '💡 ' + QuantumSimulator.challengeHintText;
    } else {
        document.getElementById('challengeHint').innerHTML = '💡 Generate a challenge first!';
    }
}

function answerChallenge(ans) {
    if (!QuantumSimulator.challengeAnswer) { 
        document.getElementById('challengeFeedback').innerHTML = '⚠️ Generate a challenge first.'; 
        return; 
    }
    
    let correct = false;
    if (QuantumSimulator.challengeAnswer === 'bell' && ans === 'bell') correct = true;
    else if (QuantumSimulator.challengeAnswer === '11' && ans === '11') correct = true;
    else if (QuantumSimulator.challengeAnswer === '00' && ans === '00') correct = true;
    
    let fb = document.getElementById('challengeFeedback');
    if (correct) { 
        fb.innerHTML = '✅ Correct! Great job.'; 
        fb.style.color = 'var(--good)';
        QuantumSimulator.score += 10;
        QuantumSimulator.streak += 1;
        if (QuantumSimulator.score > QuantumSimulator.bestScore) {
            QuantumSimulator.bestScore = QuantumSimulator.score;
            localStorage.setItem('quantumBestScore', QuantumSimulator.bestScore);
            document.getElementById('bestScore').innerText = QuantumSimulator.bestScore;
            log('🎉 New best score!');
        }
        updateScoreBoard();
    } else { 
        fb.innerHTML = '❌ Not quite. Try again!'; 
        fb.style.color = 'var(--bad)';
        QuantumSimulator.streak = 0;
        updateScoreBoard();
    }
}

function updateScoreBoard() {
    document.getElementById('scoreValue').innerText = QuantumSimulator.score;
    document.getElementById('streakValue').innerText = QuantumSimulator.streak;
}

// ============================================================
//   HELP PANEL
// ============================================================

function toggleHelp() {
    document.getElementById('helpPanel').classList.toggle('show');
    document.getElementById('overlay').classList.toggle('show');
}

// ============================================================
//   THEME TOGGLE
// ============================================================

function toggleTheme() {
    QuantumSimulator.isDarkMode = !QuantumSimulator.isDarkMode;
    document.body.classList.toggle('light-mode');
    localStorage.setItem('quantumTheme', QuantumSimulator.isDarkMode ? 'dark' : 'light');
    
    const themeBtn = document.getElementById('themeToggle');
    themeBtn.innerHTML = QuantumSimulator.isDarkMode ? '🌙' : '☀️';
    
    log(`Switched to ${QuantumSimulator.isDarkMode ? 'dark' : 'light'} mode`);
    updateUI();
}

// ============================================================
//   LOGGING
// ============================================================

function log(msg) {
    let logPanel = document.getElementById('logPanel');
    let p = document.createElement('div');
    p.innerHTML = `• ${msg}`;
    logPanel.appendChild(p);
    logPanel.scrollTop = logPanel.scrollHeight;
}

// ============================================================
//   TOAST NOTIFICATIONS
// ============================================================

function showToast(message, type = 'info') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================================
//   ROTATION GATES (NEW FEATURE)
// ============================================================

function applyRotationGate(axis, angle) {
    // Rx, Ry, Rz gates with arbitrary angle
    const cos = Math.cos(angle / 2);
    const sin = Math.sin(angle / 2);
    
    QuantumSimulator.stateHistory.push(JSON.parse(JSON.stringify(QuantumSimulator.state)));
    
    let target = parseInt(document.querySelector('input[name="targetQubit"]:checked').value);
    if (QuantumSimulator.nQubits === 1) target = 0;
    
    let newState = new Array(QuantumSimulator.state.length).fill(null).map(() => ({ re: 0, im: 0 }));
    
    if (QuantumSimulator.nQubits === 1) {
        for (let i = 0; i < 2; i++) {
            for (let j = 0; j < 2; j++) {
                let m = getRotationMatrix(axis, angle, i, j);
                if (m.re !== 0 || m.im !== 0) {
                    newState[i] = complexAdd(newState[i], complexMul(QuantumSimulator.state[j], m));
                }
            }
        }
    } else {
        // For 2-qubit, apply to target qubit
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                let m = { re: 0, im: 0 };
                if (target === 0) {
                    let rowBits = [(row >> 1) & 1, row & 1];
                    let colBits = [(col >> 1) & 1, col & 1];
                    if (rowBits[1] === colBits[1]) {
                        m = getRotationMatrix(axis, angle, rowBits[0], colBits[0]);
                    }
                } else {
                    let rowBits = [(row >> 1) & 1, row & 1];
                    let colBits = [(col >> 1) & 1, col & 1];
                    if (rowBits[0] === colBits[0]) {
                        m = getRotationMatrix(axis, angle, rowBits[1], colBits[1]);
                    }
                }
                if (m.re !== 0 || m.im !== 0) {
                    newState[row] = complexAdd(newState[row], complexMul(QuantumSimulator.state[col], m));
                }
            }
        }
    }
    
    QuantumSimulator.state = newState;
    normalizeState();
    log(`Applied R${axis}(${(angle * 180 / Math.PI).toFixed(1)}°) to qubit ${target}`);
    updateUI();
}

function getRotationMatrix(axis, angle, row, col) {
    const cos = Math.cos(angle / 2);
    const sin = Math.sin(angle / 2);
    const i = { re: 0, im: 1 };
    
    if (axis === 'x') {
        // Rx = cos(I) - i*sin(X)
        if (row === col) return { re: cos, im: 0 };
        if ((row === 0 && col === 1) || (row === 1 && col === 0)) {
            return { re: 0, im: -sin };
        }
    }
    if (axis === 'y') {
        // Ry = cos(I) - sin(Y)
        if (row === col) return { re: cos, im: 0 };
        if (row === 0 && col === 1) return { re: -sin, im: 0 };
        if (row === 1 && col === 0) return { re: sin, im: 0 };
    }
    if (axis === 'z') {
        // Rz = cos(I) - i*sin(Z)
        if (row === col && row === 0) return { re: cos, im: -sin };
        if (row === col && row === 1) return { re: cos, im: sin };
    }
    return { re: 0, im: 0 };
}

// ============================================================
//   INITIALIZATION
// ============================================================

// Update best score display
document.getElementById('bestScore').innerText = QuantumSimulator.bestScore;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    QuantumSimulator.init();
});

// Also try immediate init in case DOM is already ready
if (document.readyState !== 'loading') {
    QuantumSimulator.init();
}