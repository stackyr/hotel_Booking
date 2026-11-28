import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export default function PendingOverlay({ active, label = 'Updating...' }) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="absolute inset-0 z-20 bg-white/70 backdrop-blur-[2px] flex flex-col items-center justify-center rounded-[inherit]"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-slate-100 overflow-hidden">
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '200%' }}
              transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
              className="w-1/2 h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-amber-500 rounded-full"
            />
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 shadow-md text-xs font-semibold text-slate-800">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
            <span>{label}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
