import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Dynamic Island style floating toast */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-[100] flex flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-ios-island pointer-events-auto flex items-center gap-2.5 rounded-full bg-neutral-900/95 px-4 py-2.5 text-sm font-medium text-white shadow-ios-island backdrop-blur-xl dark:bg-neutral-800/95 border border-white/10"
          >
            {t.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-ios-green shrink-0" />}
            {t.tone === 'error' && <AlertCircle className="h-4 w-4 text-ios-red shrink-0" />}
            {t.tone === 'info' && <Info className="h-4 w-4 text-ios-blue shrink-0" />}
            <span className="whitespace-nowrap">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
