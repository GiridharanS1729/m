import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToastStore } from "../stores/toastStore";

const icons = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

export default function ToastHost() {
  const { toasts, remove } = useToastStore();
  return (
    <div className="fixed right-4 top-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = icons[toast.type] || Info;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              className="glass flex items-start gap-3 rounded-lg p-4 text-left"
            >
              <Icon className="mt-0.5 h-5 w-5 text-teal-300" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-50">{toast.title}</p>
                {toast.message ? <p className="mt-1 text-sm text-slate-400">{toast.message}</p> : null}
              </div>
              <button onClick={() => remove(toast.id)} className="rounded-md p-1 text-slate-400 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
