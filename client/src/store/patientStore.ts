import { create } from 'zustand';
import api from '../lib/axios';
import type { Patient } from '../types';

interface PatientStore {
  patients: Patient[];
  selectedPatient: Patient | null;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  fetchPatients: () => Promise<void>;
  fetchPatient: (id: string) => Promise<void>;
  createPatient: (data: Omit<Patient, 'id' | 'doctorId' | 'createdAt' | 'updatedAt'>) => Promise<Patient>;
  updatePatient: (id: string, data: Partial<Patient>) => Promise<void>;
  deletePatient: (id: string) => Promise<void>;
}

export const usePatientStore = create<PatientStore>((set) => ({
  patients: [],
  selectedPatient: null,
  loading: false,
  error: null,
  searchQuery: '',

  setSearchQuery: (query) => set({ searchQuery: query }),

  fetchPatients: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.get('/api/patients');
      set({ patients: res.data, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch patients';
      set({ error: message, loading: false });
    }
  },

  fetchPatient: async (id) => {
    set({ loading: true, error: null });
    try {
      const res = await api.get(`/api/patients/${id}`);
      set({ selectedPatient: res.data, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch patient';
      set({ error: message, loading: false });
    }
  },

  createPatient: async (data) => {
    const res = await api.post('/api/patients', data);
    const newPatient = res.data;
    set((state) => ({ patients: [newPatient, ...state.patients] }));
    return newPatient;
  },

  updatePatient: async (id, data) => {
    const res = await api.put(`/api/patients/${id}`, data);
    const updated = res.data;
    set((state) => ({
      patients: state.patients.map((p) => (p.id === id ? updated : p)),
      selectedPatient: state.selectedPatient?.id === id ? updated : state.selectedPatient,
    }));
  },

  deletePatient: async (id) => {
    await api.delete(`/api/patients/${id}`);
    set((state) => ({
      patients: state.patients.filter((p) => p.id !== id),
      selectedPatient: state.selectedPatient?.id === id ? null : state.selectedPatient,
    }));
  },
}));
