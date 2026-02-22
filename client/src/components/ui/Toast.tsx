import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { create } from 'zustand';

interface ToastData {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error' | 'warning';
}

interface ToastStore {
  toasts: ToastData[];
  addToast: (toast: Omit<ToastData, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (toast) =>
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id: crypto.randomUUID() }],
    })),
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

export function toast(data: Omit<ToastData, 'id'>) {
  useToastStore.getState().addToast(data);
}

const variantStyles = {
  default: 'border-gray-600/50 bg-bg-card',
  success: 'border-accent-teal/30 bg-accent-teal/10',
  error: 'border-accent-red/30 bg-accent-red/10',
  warning: 'border-accent-amber/30 bg-accent-amber/10',
};

export function ToastProvider() {
  const { toasts, removeToast } = useToastStore();

  return (
    <ToastPrimitive.Provider swipeDirection="right" duration={4000}>
      {toasts.map((t) => (
        <ToastPrimitive.Root
          key={t.id}
          className={cn(
            'rounded-xl border p-5 shadow-lg flex items-start gap-4',
            variantStyles[t.variant || 'default']
          )}
          onOpenChange={(open) => {
            if (!open) removeToast(t.id);
          }}
        >
          <div className="flex-1">
            <ToastPrimitive.Title className="text-sm font-bold text-text-primary">
              {t.title}
            </ToastPrimitive.Title>
            {t.description && (
              <ToastPrimitive.Description className="text-xs font-medium text-text-secondary mt-1">
                {t.description}
              </ToastPrimitive.Description>
            )}
          </div>
          <ToastPrimitive.Close className="text-text-muted hover:text-text-primary transition-colors duration-150">
            <X className="w-4 h-4" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 w-[380px] max-w-[calc(100vw-48px)]" />
    </ToastPrimitive.Provider>
  );
}
