import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, Sparkles } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const SPARKLE_PARTICLES = [
  { tx: '-74px', ty: '-26px', color: '#30D158', size: 7 },
  { tx: '-54px', ty: '28px', color: '#0A84FF', size: 6 },
  { tx: '-92px', ty: '4px', color: '#64D2FF', size: 5 },
  { tx: '-28px', ty: '-36px', color: '#FFD60A', size: 6 },
  { tx: '28px', ty: '-36px', color: '#BF5AF2', size: 7 },
  { tx: '74px', ty: '-26px', color: '#30D158', size: 6 },
  { tx: '92px', ty: '4px', color: '#0A84FF', size: 5 },
  { tx: '54px', ty: '28px', color: '#FF9F0A', size: 7 },
  { tx: '0px', ty: '34px', color: '#64D2FF', size: 5 },
  { tx: '-16px', ty: '30px', color: '#FF375F', size: 5 },
  { tx: '16px', ty: '30px', color: '#30D158', size: 6 },
  { tx: '0px', ty: '-40px', color: '#0A84FF', size: 6 },
];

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
      {/* Dynamic Island style floating toast with celebration burst */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-[100] flex flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-ios-island pointer-events-auto relative flex items-center gap-2.5 rounded-full bg-neutral-950/90 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-2xl border ${
              t.tone === 'success'
                ? 'border-ios-green/40 shadow-[0_10px_34px_rgba(48,209,88,0.28)]'
                : t.tone === 'error'
                ? 'border-ios-red/40 shadow-[0_10px_34px_rgba(255,69,58,0.28)]'
                : 'border-ios-blue/40 shadow-[0_10px_34px_rgba(10,132,255,0.28)]'
            }`}
          >
            {t.tone === 'success' && (
              <>
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {SPARKLE_PARTICLES.map((p, idx) => (
                    <span
                      key={idx}
                      className="animate-ios-sparkle absolute rounded-full"
                      style={
                        {
                          width: `${p.size}px`,
                          height: `${p.size}px`,
                          backgroundColor: p.color,
                          boxShadow: `0 0 10px ${p.color}`,
                          '--tx': p.tx,
                          '--ty': p.ty,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </span>
                <CheckCircle2 className="h-4 w-4 text-ios-green shrink-0" />
              </>
            )}
            {t.tone === 'error' && <AlertCircle className="h-4 w-4 text-ios-red shrink-0" />}
            {t.tone === 'info' && <Info className="h-4 w-4 text-ios-blue shrink-0" />}
            <span className="whitespace-nowrap">{t.message}</span>
            {t.tone === 'success' && <Sparkles className="h-3.5 w-3.5 text-ios-teal shrink-0 opacity-80" />}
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
