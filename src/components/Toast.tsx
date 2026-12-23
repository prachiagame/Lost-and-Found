import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="w-4.5 h-4.5 text-[#2C7A58] shrink-0" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4.5 h-4.5 text-[#C35D43] shrink-0" />
          ) : (
            <Info className="w-4.5 h-4.5 text-[#4A6F94] shrink-0" />
          );

        const toneBorder =
          toast.tone === 'success'
            ? 'bg-[#F4FAF7] text-[#1E3B2E]'
            : toast.tone === 'error'
              ? 'bg-[#FFF5F2] text-[#5B2216]'
              : 'bg-white text-[#1E2A38]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-up flex items-center gap-3 pl-4 pr-2 py-2.5 rounded-2xl shadow-[0_14px_32px_-10px_rgba(30,42,56,0.18)] ring-1 ring-black/5 ${toneBorder}`}
          >
            {icon}
            <p className="text-sm font-medium flex-1 min-w-0 break-words">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#5A6776] hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
