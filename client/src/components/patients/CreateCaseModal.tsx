import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as Dialog from '@radix-ui/react-dialog';
import { X, FolderPlus } from 'lucide-react';
import { useCaseStore } from '../../store/caseStore';
import { toast } from '../ui/Toast';
import { LoadingSpinner } from '../ui/LoadingSpinner';

const caseSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  notes: z.string().optional(),
});

type CaseForm = z.infer<typeof caseSchema>;

interface CreateCaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
}

export function CreateCaseModal({ open, onOpenChange, patientId, patientName }: CreateCaseModalProps) {
  const { createCase } = useCaseStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CaseForm>({
    resolver: zodResolver(caseSchema),
  });

  const onSubmit = async (data: CaseForm) => {
    setIsSubmitting(true);
    try {
      await createCase({
        patientId,
        title: data.title,
        notes: data.notes,
      });
      toast({ title: 'Case created', description: `New case for ${patientName}`, variant: 'success' });
      reset();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create case';
      toast({ title: 'Error', description: message, variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-bg-secondary border border-gray-600/50 rounded-xl w-full max-w-lg p-8 z-50 focus:outline-none" aria-describedby={undefined}>
          <div className="flex items-center justify-between mb-8">
            <Dialog.Title className="font-heading text-lg font-bold text-text-primary text-center">
              New Case
            </Dialog.Title>
            <Dialog.Close className="text-text-muted hover:text-text-primary transition-colors duration-150" aria-label="Close">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <p className="text-text-secondary text-sm mb-4">
            Creating case for <span className="text-text-primary font-medium">{patientName}</span>
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Case Title *</label>
              <input
                {...register('title')}
                type="text"
                placeholder="e.g. Routine Checkup, Orthodontic Evaluation"
                className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
              />
              {errors.title && <p className="text-accent-red text-xs mt-1">{errors.title.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Notes</label>
              <textarea
                {...register('notes')}
                rows={3}
                placeholder="Additional notes about this case..."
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
                    <FolderPlus className="w-4 h-4" />
                    Create Case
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
