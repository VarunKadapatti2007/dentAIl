import { useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import api from '../lib/axios';

interface RegisterData {
  email: string;
  password: string;
  name: string;
  clinic: string;
  specialty: string;
}

export function useAuth() {
  const { user, doctorProfile, loading, setUser, setDoctorProfile, setLoading } = useAuthStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const res = await api.get('/api/doctors/me');
          setDoctorProfile(res.data);
        } catch {
          setDoctorProfile(null);
        }
      } else {
        setDoctorProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [setUser, setDoctorProfile, setLoading]);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const register = async (data: RegisterData) => {
    await createUserWithEmailAndPassword(auth, data.email, data.password);
    const res = await api.post('/api/doctors/register', {
      name: data.name,
      clinic: data.clinic,
      specialty: data.specialty,
    });
    setDoctorProfile(res.data);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser?.email) throw new Error('Not authenticated');
    const credential = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
    await reauthenticateWithCredential(firebaseUser, credential);
    await updatePassword(firebaseUser, newPassword);
  };

  return { user, doctorProfile, loading, login, register, logout, resetPassword, changePassword };
}
