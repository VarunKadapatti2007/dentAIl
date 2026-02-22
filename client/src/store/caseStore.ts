import { create } from 'zustand';
import api from '../lib/axios';
import type { Case, Patient, XRay } from '../types';

interface CaseWithPatient extends Case {
  patient?: Patient;
}

interface CaseStore {
  cases: Case[];
  selectedCase: CaseWithPatient | null;
  caseXrays: XRay[];
  loading: boolean;
  error: string | null;
  fetchCases: (patientId?: string) => Promise<void>;
  fetchCase: (id: string) => Promise<void>;
  fetchCaseXrays: (caseId: string) => Promise<void>;
  createCase: (data: { patientId: string; title: string; notes?: string }) => Promise<Case>;
  updateCase: (id: string, data: Partial<Case>) => Promise<void>;
}

export const useCaseStore = create<CaseStore>((set) => ({
  cases: [],
  selectedCase: null,
  caseXrays: [],
  loading: false,
  error: null,

  fetchCases: async (patientId) => {
    set({ loading: true, error: null });
    try {
      const params = patientId ? { patientId } : {};
      const res = await api.get('/api/cases', { params });
      set({ cases: res.data, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch cases';
      set({ error: message, loading: false });
    }
  },

  fetchCase: async (id) => {
    set({ loading: true, error: null });
    try {
      const res = await api.get(`/api/cases/${id}`);
      set({ selectedCase: res.data, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch case';
      set({ error: message, loading: false });
    }
  },

  fetchCaseXrays: async (caseId) => {
    try {
      const res = await api.get(`/api/cases/${caseId}/xrays`);
      set({ caseXrays: res.data });
    } catch (err) {
      console.error('Failed to fetch case xrays:', err);
      set({ caseXrays: [] });
    }
  },

  createCase: async (data) => {
    const res = await api.post('/api/cases', data);
    const newCase = res.data;
    set((state) => ({ cases: [newCase, ...state.cases] }));
    return newCase;
  },

  updateCase: async (id, data) => {
    const res = await api.put(`/api/cases/${id}`, data);
    const updated = res.data;
    set((state) => ({
      cases: state.cases.map((c) => (c.id === id ? updated : c)),
      selectedCase: state.selectedCase?.id === id ? { ...state.selectedCase, ...updated } : state.selectedCase,
    }));
  },
}));
