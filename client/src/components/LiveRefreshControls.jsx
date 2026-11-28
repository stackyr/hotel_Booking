import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function LiveRefreshControls({ intervalMs = 15000, onSync }) {
  const { refreshAdminData, notify } = useApp();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  const performSync = useCallback(async () => {
    if (typeof onSync === 'function') {
      await onSync();
    } else {
      await refreshAdminData();
    }
    return new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }, [onSync, refreshAdminData]);

  const runRefresh = useCallback(
    async ({ manual = false } = {}) => {
      setIsRefreshing(true);
      try {
        const stamped = await performSync();
        setLastSyncedAt(stamped);
        if (manual) {
          notify('Latest data synced from MongoDB');
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [performSync, notify]
  );

  useEffect(() => {
    let cancelled = false;
    performSync().then((stamped) => {
      if (!cancelled) setLastSyncedAt(stamped);
    });
    return () => {
      cancelled = true;
    };
  }, [performSync]);

  useEffect(() => {
    if (!autoRefresh) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        runRefresh({ manual: false });
      }
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runRefresh({ manual: false });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [autoRefresh, intervalMs, runRefresh]);

  const intervalSeconds = Math.round(intervalMs / 1000);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setAutoRefresh((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
          autoRefresh
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
        }`}
        title="Toggle periodic background sync"
      >
        <span
          className={`w-2 h-2 rounded-full ${
            autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
          }`}
        />
        {autoRefresh ? `Auto (${intervalSeconds}s)` : 'Auto Paused'}
      </button>

      <button
        type="button"
        disabled={isRefreshing}
        onClick={() => runRefresh({ manual: true })}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-xs transition cursor-pointer disabled:opacity-65"
        title={`Last updated ${lastSyncedAt}`}
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
        <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
        <span className="hidden sm:inline font-mono-num text-[10px] text-slate-400">
          {lastSyncedAt}
        </span>
      </button>
    </div>
  );
}
