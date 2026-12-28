import React, { useState } from 'react';
import { AlertCircle, ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import type { AllBalances, FuelType, Transaction } from '../types/inventory.ts';
import {
  formatQuantityNumber,
  getFuelLabel,
  getTodayDateString,
  previewTransfer,
} from '../utils/inventoryEngine.ts';

interface TransferPageProps {
  balances: AllBalances;
  onAddTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const TransferPage: React.FC<TransferPageProps> = ({ balances, onAddTransaction }) => {
  const [date, setDate] = useState(getTodayDateString());
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [cans, setCans] = useState<number>(1);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const currentBalance = balances[fuelType];
  const preview = previewTransfer(currentBalance, fuelType, cans);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (!date) {
      setFeedback({ type: 'error', message: 'ရက်စွဲ ရွေးချယ်ပေးပါ။' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAddTransaction({
        type: 'transfer',
        date,
        fuelType,
        unit: 'can',
        quantity: cans,
        party: '',
        note: note.trim(),
      });

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `${getFuelLabel(fuelType)} ပီပါမှ ပုံးသီးသန့်သို့ ${cans} ပုံး ပြောင်းထည့်ပြီးပါပြီ။`,
        });
        setNote('');
      } else {
        setFeedback({ type: 'error', message: res.error || 'ပြောင်းထည့်ရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ပီပါမှ ပုံးသို့ ပြောင်းထည့်ခြင်း</h2>
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-4 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label
                  htmlFor="tr-date"
                  className="block text-sm font-semibold leading-5 text-slate-700"
                >
                  ရက်စွဲ
                </label>
                <input
                  id="tr-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="font-mono-num mt-1.5 flex h-[44px] w-full min-w-0 max-w-full items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-left text-sm leading-5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>

              <div className="min-w-0">
                <span className="block text-sm font-semibold leading-5 text-slate-700">
                  ဆီအမျိုးအစား
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(['petrol', 'diesel'] as FuelType[]).map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => setFuelType(ft)}
                      className={`h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                        fuelType === ft
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {getFuelLabel(ft)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <span className="font-medium text-slate-600">
                {getFuelLabel(fuelType)} လက်ရှိပီပါလက်ကျန်
              </span>
              <span className="font-mono-num font-bold text-slate-900">
                ပီပါအပြည့် {currentBalance.fullBarrels} လုံး · အဖွင့်{' '}
                {formatQuantityNumber(currentBalance.openBarrelRemaining)} ပုံးစာ
              </span>
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-700">
                ပြောင်းထည့်မည့် ပုံးအရေအတွက်
              </span>
              <div className="mt-2 grid grid-cols-7 gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCans(num)}
                    className={`font-mono-num min-h-[48px] rounded-lg border text-base font-bold transition-colors ${
                      cans === num
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-blue-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="tr-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက်
              </label>
              <textarea
                id="tr-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {!preview.ok && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{preview.error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !preview.ok}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <ArrowLeftRight className="h-5 w-5" />
              <span>{submitting ? 'ပြောင်းထည့်နေပါသည်...' : 'ပုံးသီးသန့်သို့ ပြောင်းထည့်မည်'}</span>
            </button>
          </div>
    </form>
  );
};
