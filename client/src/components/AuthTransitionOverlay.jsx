import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function AuthTransitionOverlay() {
  const { authTransition, settings } = useApp();
  const isLogout = authTransition?.mode === 'logout';

  return (
    <AnimatePresence>
      {authTransition && (
        <motion.div
          key="auth-transition-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel no-hover-card rounded-3xl p-7 sm:p-8 max-w-sm w-full text-center space-y-5 shadow-2xl border border-white/60 bg-white/95"
          >
            <div className="relative w-14 h-14 mx-auto">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
                className={`absolute inset-0 rounded-2xl border-2 border-dashed ${
                  isLogout ? 'border-rose-300' : 'border-blue-300'
                }`}
              />
              <div
                className={`w-full h-full rounded-2xl flex items-center justify-center shadow-sm ${
                  isLogout ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-700'
                }`}
              >
                {isLogout ? (
                  <LogOut className="w-6 h-6" />
                ) : authTransition.role === 'DEVELOPER' ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <LogIn className="w-6 h-6" />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                {settings?.shortName || 'Aurelia'} Security
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                {authTransition.title}
              </h2>
              <p className="text-xs text-slate-500">{authTransition.subtitle}</p>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={{ width: '15%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full rounded-full ${
                  isLogout
                    ? 'bg-gradient-to-r from-rose-400 to-rose-600'
                    : 'bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-500'
                }`}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
