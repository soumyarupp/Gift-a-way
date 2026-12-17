import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-festive backdrop-blur-md',
                toast.variant === 'success' &&
                  'border-christmas-emerald/30 bg-white text-christmas-navy',
                toast.variant === 'error' &&
                  'border-christmas-red/35 bg-white text-christmas-navy',
                toast.variant === 'warning' &&
                  'border-christmas-gold/50 bg-christmas-snow text-christmas-navy',
                toast.variant === 'info' &&
                  'border-christmas-navy/20 bg-white text-christmas-navy'
              )}
            >
              <div className="mt-0.5 shrink-0">
                {toast.variant === 'success' && (
                  <CheckCircle2 className="h-5 w-5 text-christmas-emerald" />
                )}
                {toast.variant === 'error' && (
                  <AlertCircle className="h-5 w-5 text-christmas-red" />
                )}
                {toast.variant === 'warning' && (
                  <AlertCircle className="h-5 w-5 text-christmas-gold-dark" />
                )}
                {toast.variant === 'info' && <Info className="h-5 w-5 text-christmas-navy" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-christmas-navy">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-christmas-navy/70">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded-lg p-1 text-christmas-navy/40 transition-colors hover:bg-christmas-cream hover:text-christmas-navy"
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
