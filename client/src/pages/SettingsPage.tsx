import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Settings, User, Mail, Key, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAuthStore } from '../store/authStore';
import { toast } from '../components/ui/Toast';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import api from '../lib/axios';
import { cn } from '../lib/utils';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  clinic: z.string().min(2, 'Clinic name must be at least 2 characters'),
  specialty: z.string().min(1, 'Specialty is required'),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

const specialties = [
  'General Dentistry',
  'Orthodontics',
  'Endodontics',
  'Oral Surgery',
  'Pediatric Dentistry',
  'Periodontics',
];

export function SettingsPage() {
  const { doctorProfile, changePassword } = useAuth();
  const { setDoctorProfile } = useAuthStore();
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors, isDirty: profileDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: doctorProfile?.name ?? '',
      clinic: doctorProfile?.clinic ?? '',
      specialty: doctorProfile?.specialty ?? '',
    },
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  useEffect(() => {
    if (doctorProfile) {
      resetProfile({
        name: doctorProfile.name,
        clinic: doctorProfile.clinic,
        specialty: doctorProfile.specialty,
      });
    }
  }, [doctorProfile, resetProfile]);

  const onProfileSubmit = async (data: ProfileForm) => {
    setSavingProfile(true);
    try {
      const res = await api.put('/api/doctors/me', data);
      setDoctorProfile(res.data);
      resetProfile(data);
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update profile';
      toast({ title: 'Update failed', description: message, variant: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const onPasswordSubmit = async (data: PasswordForm) => {
    setChangingPassword(true);
    try {
      await changePassword(data.currentPassword, data.newPassword);
      resetPassword();
      toast({ title: 'Password changed', variant: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to change password';
      toast({ title: 'Password change failed', description: message, variant: 'error' });
    } finally {
      setChangingPassword(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 bg-bg-secondary border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-teal/50';
  const labelClass = 'block text-xs font-medium text-text-secondary mb-1.5';

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8 text-center">
        <h1 className="font-heading text-2xl font-bold text-text-primary">Settings</h1>
        <p className="text-text-secondary text-sm mt-1 font-medium">Manage your account and preferences</p>
      </div>

      <div className="space-y-10">
        {/* Profile Section */}
        <section className="bg-bg-card border border-gray-600/50 rounded-xl p-8 min-h-[200px]">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl bg-accent-teal/20 flex items-center justify-center">
              <User className="w-5 h-5 text-accent-teal" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold text-text-primary">Profile</h2>
              <p className="text-xs text-text-muted">Update your professional information</p>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-4">
            <div>
              <label htmlFor="name" className={labelClass}>
                Full Name
              </label>
              <input
                id="name"
                type="text"
                {...registerProfile('name')}
                className={cn(inputClass, profileErrors.name && 'border-accent-red')}
                placeholder="Dr. Jane Smith"
              />
              {profileErrors.name && (
                <p className="text-xs text-accent-red mt-1">{profileErrors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="clinic" className={labelClass}>
                Clinic Name
              </label>
              <input
                id="clinic"
                type="text"
                {...registerProfile('clinic')}
                className={cn(inputClass, profileErrors.clinic && 'border-accent-red')}
                placeholder="Sunshine Dental Clinic"
              />
              {profileErrors.clinic && (
                <p className="text-xs text-accent-red mt-1">{profileErrors.clinic.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="specialty" className={labelClass}>
                Specialty
              </label>
              <select
                id="specialty"
                {...registerProfile('specialty')}
                className={cn(inputClass, 'cursor-pointer')}
              >
                <option value="">Select specialty</option>
                {specialties.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {profileErrors.specialty && (
                <p className="text-xs text-accent-red mt-1">{profileErrors.specialty.message}</p>
              )}
            </div>

            <div>
              <label className={labelClass}>Email</label>
              <div className="flex items-center gap-2 px-3 py-2 bg-bg-secondary border border-gray-600/50 rounded-xl text-text-muted text-sm">
                <Mail className="w-4 h-4 flex-shrink-0" />
                <span>{doctorProfile?.email || '—'}</span>
              </div>
              <p className="text-[10px] text-text-muted mt-1">
                Email is managed by your account and cannot be changed here.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingProfile || !profileDirty}
              className="flex items-center justify-center gap-2 px-5 py-3 bg-accent-teal text-black text-sm font-bold rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
            >
              {savingProfile ? (
                <>
                  <LoadingSpinner size="sm" />
                  Saving...
                </>
              ) : (
                'Save profile'
              )}
            </button>
          </form>
        </section>

        {/* Change Password Section */}
        <section className="bg-bg-card border border-gray-600/50 rounded-xl p-8 min-h-[200px]">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl bg-accent-amber/20 flex items-center justify-center">
              <Key className="w-5 h-5 text-accent-amber" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold text-text-primary">
                Change Password
              </h2>
              <p className="text-xs text-text-muted">Update your account password</p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-4">
            <div>
              <label htmlFor="currentPassword" className={labelClass}>
                Current Password
              </label>
              <div className="relative">
                <input
                  id="currentPassword"
                  type={showCurrentPassword ? 'text' : 'password'}
                  {...registerPassword('currentPassword')}
                  className={cn(inputClass, 'pr-10', passwordErrors.currentPassword && 'border-accent-red')}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                  aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <p className="text-xs text-accent-red mt-1">
                  {passwordErrors.currentPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="newPassword" className={labelClass}>
                New Password
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  {...registerPassword('newPassword')}
                  className={cn(inputClass, 'pr-10', passwordErrors.newPassword && 'border-accent-red')}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordErrors.newPassword && (
                <p className="text-xs text-accent-red mt-1">{passwordErrors.newPassword.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirmPassword" className={labelClass}>
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                {...registerPassword('confirmPassword')}
                className={cn(inputClass, passwordErrors.confirmPassword && 'border-accent-red')}
                placeholder="••••••••"
              />
              {passwordErrors.confirmPassword && (
                <p className="text-xs text-accent-red mt-1">
                  {passwordErrors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="flex items-center justify-center gap-2 px-4 py-2 border border-accent-teal/60 text-accent-teal text-sm font-bold rounded-xl hover:bg-accent-teal/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {changingPassword ? (
                <>
                  <LoadingSpinner size="sm" />
                  Updating...
                </>
              ) : (
                'Change password'
              )}
            </button>
          </form>
        </section>

        {/* Account Info */}
        <section className="bg-bg-card border border-gray-600/50 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-bg-secondary flex items-center justify-center">
              <Settings className="w-5 h-5 text-text-muted" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-bold text-text-primary">Account</h2>
              <p className="text-xs text-text-muted">Your DentalAI account details</p>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-600/50">
              <span className="text-text-muted">Account ID</span>
              <span className="text-text-primary font-mono text-xs truncate max-w-[200px]">
                {doctorProfile?.uid || '—'}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-600/50">
              <span className="text-text-muted">Email</span>
              <span className="text-text-primary truncate max-w-[200px]">
                {doctorProfile?.email || '—'}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-text-muted">Member since</span>
              <span className="text-text-primary">
                {(() => {
                  const t = doctorProfile?.createdAt;
                  if (!t) return '—';
                  if (typeof t === 'object' && t !== null && '_seconds' in t) {
                    return new Date((t as { _seconds: number })._seconds * 1000).toLocaleDateString();
                  }
                  if (typeof t === 'string' || typeof t === 'number') {
                    return new Date(t).toLocaleDateString();
                  }
                  return '—';
                })()}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
