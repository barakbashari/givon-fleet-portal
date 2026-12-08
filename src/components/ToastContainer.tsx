import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFleet();

  return (
    <div className="fixed bottom-5 left-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const styles = {
            success: {
              bg: 'bg-white border-emerald-200',
              iconBg: 'bg-emerald-100 text-emerald-600',
              icon: <CheckCircle2 className="w-5 h-5" />,
            },
            error: {
              bg: 'bg-white border-rose-200',
              iconBg: 'bg-rose-100 text-rose-600',
              icon: <AlertCircle className="w-5 h-5" />,
            },
            warning: {
              bg: 'bg-white border-amber-200',
              iconBg: 'bg-amber-100 text-amber-600',
              icon: <AlertTriangle className="w-5 h-5" />,
            },
            info: {
              bg: 'bg-white border-blue-200',
              iconBg: 'bg-blue-100 text-blue-600',
              icon: <Info className="w-5 h-5" />,
            },
          }[toast.type];

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -40, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg shadow-slate-900/10 backdrop-blur-md ${styles.bg}`}
            >
              <div className={`mt-0.5 shrink-0 rounded-xl p-2 ${styles.iconBg}`}>{styles.icon}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 leading-snug">{toast.title}</p>
                {toast.message && (
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{toast.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                aria-label="סגור התראה"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
