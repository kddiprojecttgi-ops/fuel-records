import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface ReloadButtonProps {
  onReload: () => Promise<void>;
}

export const ReloadButton: React.FC<ReloadButtonProps> = ({ onReload }) => {
  const [reloadState, setReloadState] = useState<{ active: boolean; percent: number }>({
    active: false,
    percent: 0,
  });
  const timerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const handleClick = async () => {
    if (reloadState.active) return;

    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);

    setReloadState({ active: true, percent: 18 });
    timerRef.current = window.setInterval(() => {
      setReloadState((prev) => {
        if (!prev.active || prev.percent >= 90) return prev;
        const step = prev.percent < 60 ? 14 : 6;
        return { ...prev, percent: Math.min(90, prev.percent + step) };
      });
    }, 35);

    const minAnimDelay = new Promise((resolve) => window.setTimeout(resolve, 160));
    await Promise.all([onReload(), minAnimDelay]);

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setReloadState({ active: true, percent: 100 });
    finishTimerRef.current = window.setTimeout(() => {
      setReloadState({ active: false, percent: 0 });
    }, 120);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={reloadState.active}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-75 whitespace-nowrap sm:text-sm"
      >
        <RefreshCw className={`h-4 w-4 shrink-0 ${reloadState.active ? 'animate-spin' : ''}`} />
        <span>
          {reloadState.active ? (
            <span className="font-mono-num">{reloadState.percent}%</span>
          ) : (
            'Reload'
          )}
        </span>
      </button>

      {reloadState.active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ပြန်လည်စတင်နေပါသည်"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <RefreshCw className="h-5 w-5 animate-spin" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">ပြန်လည်စတင်နေပါသည်</div>
                  <div className="text-xs text-slate-500">
                    စာရင်းအချက်အလက်များ စစ်ဆေးနေပါသည်...
                  </div>
                </div>
              </div>
              <div className="font-mono-num text-xl font-bold text-blue-700">
                {reloadState.percent}%
              </div>
            </div>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-[width] duration-100 ease-out"
                style={{ width: `${reloadState.percent}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
