import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AuthLayout } from '../components/auth/AuthLayout';
import { toast } from '../components/ui/Toast';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsSubmitting(true);
    try {
      await login(data.email, data.password);
      navigate('/');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      toast({ title: 'Login failed', description: message, variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    const email = getValues('email');
    if (!email) {
      toast({ title: 'Enter your email', description: 'Please enter your email address first', variant: 'warning' });
      return;
    }
    setIsResetting(true);
    try {
      await resetPassword(email);
      toast({ title: 'Reset email sent', description: 'Check your inbox for password reset instructions', variant: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send reset email';
      toast({ title: 'Reset failed', description: message, variant: 'error' });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="flex flex-1 items-center justify-center p-8 sm:p-10 overflow-y-auto">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <h1 className="font-heading text-4xl font-bold text-white">
              Dental<span className="text-accent-teal">AI</span>
            </h1>
          </div>

          <div className="mb-8 text-center">
            <h2 className="font-heading text-2xl font-bold text-white">Welcome back</h2>
            <p className="text-white/70 text-sm mt-1 font-medium">Sign in to your account</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            {/* Email */}
            <div className="space-y-2 mb-6">
              <label className="block text-sm font-bold text-white">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none" />
                <input
                  {...register('email')}
                  type="email"
                  placeholder="doctor@clinic.com"
                  style={{ paddingLeft: '2.75rem' }}
                  className="w-full pr-4 py-2.5 bg-white/5 border border-gray-500/50 rounded-xl text-white text-sm placeholder:text-white/40 focus:outline-none focus:border-gray-400/60 focus:ring-1 focus:ring-gray-400/30 transition-colors duration-150"
                />
              </div>
              {errors.email && <p className="text-accent-red text-xs mt-1">{errors.email.message}</p>}
            </div>

            {/* Password */}
            <div className="space-y-2 mb-6">
              <label className="block text-sm font-bold text-white">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  style={{ paddingLeft: '2.75rem' }}
                  className="w-full pr-10 py-2.5 bg-white/5 border border-gray-500/50 rounded-xl text-white text-sm placeholder:text-white/40 focus:outline-none focus:border-gray-400/60 focus:ring-1 focus:ring-gray-400/30 transition-colors duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white/80 transition-colors duration-150"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-accent-red text-xs mt-1">{errors.password.message}</p>}
            </div>

            {/* Forgot password */}
            <div className="text-right mb-6">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isResetting}
                className="text-accent-teal text-xs hover:underline disabled:opacity-50"
              >
                {isResetting ? 'Sending...' : 'Forgot password?'}
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity duration-150"
            >
              {isSubmitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-white/70 mt-6">
            New here?{' '}
            <Link to="/register" className="text-accent-teal hover:underline font-medium">
              Create your account
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
