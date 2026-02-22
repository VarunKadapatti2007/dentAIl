import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as Dialog from '@radix-ui/react-dialog';
import { X, UserPlus } from 'lucide-react';
import { usePatientStore } from '../../store/patientStore';
import { toast } from '../ui/Toast';
import { LoadingSpinner } from '../ui/LoadingSpinner';

const patientSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  dob: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().min(5, 'Phone number is required'),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
  medicalHistory: z.string().optional(),
});

type PatientForm = z.infer<typeof patientSchema>;

interface AddPatientModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function calculateAge(dob: string): number {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function AddPatientModal({ open, onOpenChange }: AddPatientModalProps) {
  const { createPatient } = usePatientStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PatientForm>({
    resolver: zodResolver(patientSchema),
  });

  const onSubmit = async (data: PatientForm) => {
    setIsSubmitting(true);
    try {
      await createPatient({
        name: data.name,
        dob: data.dob,
        age: calculateAge(data.dob),
        gender: data.gender,
        phone: data.phone,
        email: data.email || undefined,
        medicalHistory: data.medicalHistory || undefined,
      });
      toast({ title: 'Patient added', description: `${data.name} has been added to your roster`, variant: 'success' });
      reset();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add patient';
      toast({ title: 'Error', description: message, variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-bg-secondary border border-gray-600/50 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-8 z-50 focus:outline-none" aria-describedby={undefined}>
          <div className="flex items-center justify-between mb-8">
            <Dialog.Title className="font-heading text-lg font-bold text-text-primary text-center">
              Add New Patient
            </Dialog.Title>
            <Dialog.Close className="text-text-muted hover:text-text-primary transition-colors duration-150" aria-label="Close">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Full Name *</label>
              <input
                {...register('name')}
                type="text"
                placeholder="John Doe"
                className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
              />
              {errors.name && <p className="text-accent-red text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1.5">Date of Birth *</label>
                <input
                  {...register('dob')}
                  type="date"
                  className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
                />
                {errors.dob && <p className="text-accent-red text-xs mt-1">{errors.dob.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1.5">Gender *</label>
                <select
                  {...register('gender')}
                  defaultValue=""
                  className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150 appearance-none"
                >
                  <option value="" disabled>Select</option>
                  <option value="male" className="bg-bg-card">Male</option>
                  <option value="female" className="bg-bg-card">Female</option>
                  <option value="other" className="bg-bg-card">Other</option>
                </select>
                {errors.gender && <p className="text-accent-red text-xs mt-1">{errors.gender.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Phone *</label>
              <input
                {...register('phone')}
                type="tel"
                placeholder="+1 (555) 123-4567"
                className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
              />
              {errors.phone && <p className="text-accent-red text-xs mt-1">{errors.phone.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Email</label>
              <input
                {...register('email')}
                type="email"
                placeholder="patient@email.com"
                className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
              />
              {errors.email && <p className="text-accent-red text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Medical History</label>
              <textarea
                {...register('medicalHistory')}
                rows={3}
                placeholder="Relevant medical history, allergies, medications..."
                className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150 resize-none"
              />
            </div>

            <div className="flex gap-4 pt-4">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="flex-1 py-2.5 border border-gray-600/50 text-text-secondary rounded-xl text-sm font-medium hover:bg-bg-card transition-colors duration-150"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity duration-150"
              >
                {isSubmitting ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Add Patient
                  </>
                )}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
