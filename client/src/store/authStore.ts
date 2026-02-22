import { create } from 'zustand';
import type { User as FirebaseUser } from 'firebase/auth';
import type { Doctor } from '../types';

interface AuthStore {
  user: FirebaseUser | null;
  doctorProfile: Doctor | null;
  loading: boolean;
  setUser: (user: FirebaseUser | null) => void;
  setDoctorProfile: (profile: Doctor | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  doctorProfile: null,
  loading: true,
  setUser: (user) => set({ user }),
  setDoctorProfile: (profile) => set({ doctorProfile: profile }),
  setLoading: (loading) => set({ loading }),
}));
