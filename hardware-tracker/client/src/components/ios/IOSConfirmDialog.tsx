import React from 'react';
import { createPortal } from 'react-dom';

interface IOSConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const IOSConfirmDialog: React.FC<IOSConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="animate-ios-fade fixed inset-0 bg-black/45 backdrop-blur-sm" onClick={onCancel} />
      <div className="animate-ios-sheet relative z-10 w-full max-w-[300px] overflow-hidden rounded-[18px] bg-ios-glass-strong shadow-ios-lg border border-ios-separator backdrop-blur-2xl text-center">
        <div className="px-5 pt-5 pb-4">
          <h3 className="text-[17px] font-semibold text-ios-label">{title}</h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ios-secondary">{message}</p>
        </div>
        <div className="grid grid-cols-2 border-t border-ios-separator divide-x divide-ios-separator">
          <button
            type="button"
            onClick={onCancel}
            className="py-3 text-[16px] font-normal text-ios-blue hover:bg-ios-fill transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`py-3 text-[16px] font-semibold hover:bg-ios-fill transition-colors ${
              destructive ? 'text-ios-red' : 'text-ios-blue'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
