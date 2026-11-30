export type Gate = { gate: string; qubit: number; control?: number; control1?: number; control2?: number; theta?: number };
export type SimRequest = { qubits: number; gates: Gate[]; shots: number; noise: number; seed?: number };
export type SimResult = { qubits: number; shots: number; counts: Record<string, number>; probabilities: Record<string, number>; statevector: { basis: string; real: number; imag: number }[]; noise: number; gate_count: number; depth: number; qiskit_version: string; circuit: string };
const API = (import.meta.env.VITE_QSIM_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
async function request<T>(path: string, body?: unknown): Promise<T> {
 const response = await fetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
 const data = await response.json(); if (!response.ok) throw new Error(data.detail || 'Quantum API request failed'); return data as T;
}
export const health = () => request<{status:string;engine:string;qiskit_version:string}>('/api/health');
export const simulate = (payload: SimRequest) => request<SimResult>('/api/simulate', payload);
export const runPreset = (name:string, options:Record<string,unknown>={}) => request<{algorithm:string;request:SimRequest;result:SimResult}>('/api/algorithms/'+name, options);
export const exportQasm = (payload:SimRequest) => request<{qasm2:string;qasm3:string}>('/api/qasm/export',payload);
export const importQasm = (qasm:string) => request<{qubits:number;qasm2:string;qasm3:string;circuit:string;gates:Gate[]}>('/api/qasm/import',{qasm});
