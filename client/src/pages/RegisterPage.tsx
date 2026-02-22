import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, User, Building2, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { BrandingPanel } from '../components/auth/BrandingPanel';
import { toast } from '../components/ui/Toast';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    clinic: z.string().min(2, 'Clinic name must be at least 2 characters'),
    specialty: z.string().min(1, 'Please select a specialty'),
    email: z.string().email('Please enter a valid email'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

const specialties = [
  'General Dentistry',
  'Orthodontics',
  'Endodontics',
  'Oral Surgery',
  'Pediatric Dentistry',
  'Periodontics',
];

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    setIsSubmitting(true);
    try {
      await registerUser({
        email: data.email,
        password: data.password,
        name: data.name,
        clinic: data.clinic,
        specialty: data.specialty,
      });
      toast({ title: 'Account created', description: 'Welcome to DentalAI!', variant: 'success' });
      navigate('/');
    } catch (err: unknown) {
      let message = 'Registration failed';
      if (err && typeof err === 'object' && 'code' in err) {
        const code = (err as { code?: string }).code;
        if (code === 'auth/email-already-in-use') message = 'This email is already registered. Try signing in.';
        else if (code === 'auth/operation-not-allowed') message = 'Email sign-up is disabled. Contact support.';
        else if (code === 'auth/weak-password') message = 'Password is too weak. Use at least 6 characters.';
        else if (code === 'auth/invalid-email') message = 'Please enter a valid email address.';
      } else if (err instanceof Error) {
        message = err.message;
      }
      toast({ title: 'Registration failed', description: message, variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
      <BrandingPanel />

      <div className="flex items-center justify-center p-6 sm:p-8 overflow-y-auto">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8">
            <h1 className="font-heading text-2xl font-bold text-text-primary">
              Dental<span className="text-accent-teal">AI</span>
            </h1>
          </div>

          <div className="mb-8">
            <h2 className="font-heading text-2xl font-bold text-text-primary">Create your account</h2>
            <p className="text-text-secondary text-sm mt-1">Get started with AI-powered dental analysis</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register('name')}
                  type="text"
                  placeholder="Dr. Jane Smith"
                  className="w-full pl-10 pr-4 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
              </div>
              {errors.name && <p className="text-accent-red text-xs mt-1">{errors.name.message}</p>}
            </div>

            {/* Clinic */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Clinic / Practice Name</label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register('clinic')}
                  type="text"
                  placeholder="Bright Smile Dental"
                  className="w-full pl-10 pr-4 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
              </div>
              {errors.clinic && <p className="text-accent-red text-xs mt-1">{errors.clinic.message}</p>}
            </div>

            {/* Specialty */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Specialty</label>
              <select
                {...register('specialty')}
                className="w-full px-4 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150 appearance-none"
                defaultValue=""
              >
                <option value="" disabled className="text-text-muted">
                  Select your specialty
                </option>
                {specialties.map((s) => (
                  <option key={s} value={s} className="bg-bg-card">
                    {s}
                  </option>
                ))}
              </select>
              {errors.specialty && <p className="text-accent-red text-xs mt-1">{errors.specialty.message}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register('email')}
                  type="email"
                  placeholder="doctor@clinic.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
              </div>
              {errors.email && <p className="text-accent-red text-xs mt-1">{errors.email.message}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors duration-150"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-accent-red text-xs mt-1">{errors.password.message}</p>}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register('confirmPassword')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm your password"
                  className="w-full pl-10 pr-4 py-2.5 bg-bg-card border border-border rounded-lg text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-accent-red text-xs mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-accent-teal text-bg-primary font-semibold text-sm rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity duration-150 mt-6"
            >
              {isSubmitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Create Account
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-text-secondary mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-accent-teal hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
