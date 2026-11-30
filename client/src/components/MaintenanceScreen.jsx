import { Wrench } from 'lucide-react';

export default function MaintenanceScreen() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-slate-950 text-white select-none">
      <div className="max-w-md w-full rounded-3xl bg-white/5 border border-white/10 backdrop-blur-xl p-8 sm:p-10 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-amber-500/15 border border-amber-400/30 text-amber-300">
          <Wrench className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-amber-500/15 text-amber-300 border border-amber-400/25">
            503 • Maintenance
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Maintenance Mode On by Dev
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Scheduled system maintenance is currently active. All public and admin services are temporarily paused.
        </p>
      </div>
    </div>
  );
}
