import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function SplashPreloader() {
  const { settings, isBootstrapping } = useApp();
  const [timerDone, setTimerDone] = useState(false);
  const [progress, setProgress] = useState(0);

  const visible = !timerDone || isBootstrapping;

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(45), 100);
    const t2 = setTimeout(() => setProgress(88), 480);
    const t3 = setTimeout(() => setProgress(100), 850);
    const t4 = setTimeout(() => setTimerDone(true), 1200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  // Lock page scrollbars completely while loading screen is visible
  useEffect(() => {
    if (visible) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash-preloader"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.04,
            transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-slate-950 text-white"
        >
          <motion.img
            src={settings.heroImage}
            alt=""
            initial={{ scale: 1.15, opacity: 0.2 }}
            animate={{ scale: 1.03, opacity: 0.45 }}
            exit={{ scale: 1, opacity: 0.9 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/60 to-slate-950/90" />

          <div className="relative z-10 px-6 max-w-md w-full text-center space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-amber-200 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                {settings.tagline || 'Luxury Hospitality'}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {settings.hotelName === 'Loading...' ? 'Aurelia Grand Sanctuary' : settings.hotelName}
              </h1>
            </motion.div>

            <div className="space-y-2">
              <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-white"
                  initial={{ width: '0%' }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300/80">
                <span>Preparing Sanctuary</span>
                <span>{progress}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
