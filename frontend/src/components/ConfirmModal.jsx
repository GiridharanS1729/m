import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";

export default function ConfirmModal({ open, title, message, confirmLabel = "Confirm", onConfirm, onClose }) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 10 }}
            className="glass w-full max-w-md rounded-lg p-6"
          >
            <AlertTriangle className="h-9 w-9 text-amber-300" />
            <h2 className="mt-4 text-xl font-semibold text-white">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={onClose} className="btn btn-muted">Cancel</button>
              <button onClick={onConfirm} className="btn btn-danger">{confirmLabel}</button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
