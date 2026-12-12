import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const STYLES = {
  error: { box: 'bg-red-600 text-white', Icon: AlertCircle },
  success: { box: 'bg-green-600 text-white', Icon: CheckCircle2 },
  info: { box: 'bg-slate-900 text-white', Icon: Info },
};

/** Small non-blocking notification pinned to the bottom of the screen. */
const Toast = ({ toast, onDismiss }) => {
  if (!toast) return null;
  const { box, Icon } = STYLES[toast.type] || STYLES.error;
  return (
    <div className="fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4 pointer-events-none">
      <div
        key={toast.id}
        role={toast.type === 'error' ? 'alert' : 'status'}
        aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
        className={`pointer-events-auto flex items-start gap-3 max-w-md w-full rounded-2xl shadow-xl px-4 py-3 text-sm font-medium ${box}`}
      >
        <Icon size={18} className="shrink-0 mt-0.5" />
        <div className="flex-1 break-words">{toast.message}</div>
        <button type="button" onClick={onDismiss} className="shrink-0 opacity-80 hover:opacity-100" aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

export default Toast;
