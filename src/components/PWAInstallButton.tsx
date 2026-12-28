import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Home Screen တွင်ထည့်သွင်းရန်</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-blue-700 bg-blue-900/70 px-3.5 py-2 text-xs font-semibold text-blue-50 transition-colors hover:bg-blue-800 whitespace-nowrap"
        >
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>iPhone Home Screen ထည့်ရန်</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png"
                    alt="ဆီပုံးစာရင်း App Icon"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                  />
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      iOS Home Screen တွင် ထည့်သွင်းရန်
                    </h3>
                    <p className="text-xs text-slate-500">Safari Browser မှတစ်ဆင့်</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="ပိတ်ရန်"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-blue-700">၁။</span>
                  <span>
                    Safari အောက်ခြေရှိ <strong className="inline-flex items-center gap-1"><Share className="inline h-3.5 w-3.5" /> Share</strong> ခလုတ်ကို နှိပ်ပါ။
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-blue-700">၂။</span>
                  <span>
                    အောက်သို့ဆွဲချပြီး <strong>Add to Home Screen</strong> ကို ရွေးချယ်ပါ။
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-blue-700">၃။</span>
                  <span>
                    ညာဘက်အပေါ်ရှိ <strong>Add</strong> ကို နှိပ်ပြီး Shortcut ထုတ်ယူနိုင်ပါသည်။
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[42px] w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                နားလည်ပါပြီ
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
