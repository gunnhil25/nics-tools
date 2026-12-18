import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface IOSSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  maxWidth?: string;
  children: React.ReactNode;
}

export const IOSSheet: React.FC<IOSSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  primaryLabel = 'Done',
  onPrimary,
  primaryDisabled,
  primaryLoading,
  maxWidth = 'max-w-xl',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Blurred backdrop */}
      <div
        className="animate-ios-fade fixed inset-0 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Sheet container */}
      <div
        className={`animate-ios-sheet relative z-10 flex max-h-[90vh] w-full ${maxWidth} flex-col overflow-hidden rounded-[24px] bg-ios-bg shadow-ios-lg border border-ios-separator`}
      >
        {/* iOS grabber on mobile */}
        <div className="flex justify-center pt-2 pb-1 sm:hidden bg-ios-surface">
          <div className="h-1 w-9 rounded-full bg-neutral-300 dark:bg-neutral-600" />
        </div>

        {/* Navigation Bar */}
        <div className="flex items-center justify-between border-b border-ios-separator bg-ios-glass-strong px-4 py-3.5 backdrop-blur-xl">
          <button
            type="button"
            onClick={onClose}
            className="text-[16px] font-normal text-ios-blue hover:opacity-75 ios-press min-w-[60px] text-left"
          >
            Cancel
          </button>

          <div className="text-center px-2">
            <h2 className="text-[16px] font-semibold tracking-tight text-ios-label">{title}</h2>
            {subtitle && <p className="text-[11px] text-ios-secondary">{subtitle}</p>}
          </div>

          {onPrimary ? (
            <button
              type="button"
              disabled={primaryDisabled || primaryLoading}
              onClick={onPrimary}
              className="text-[16px] font-semibold text-ios-blue hover:opacity-75 disabled:opacity-40 ios-press min-w-[60px] text-right"
            >
              {primaryLoading ? 'Saving…' : primaryLabel}
            </button>
          ) : (
            <div className="min-w-[60px]" />
          )}
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 space-y-4">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
