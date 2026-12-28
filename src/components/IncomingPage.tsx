import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowDownCircle, CheckCircle2 } from 'lucide-react';
import type { AllBalances, FuelType, IncomingUnit, Transaction } from '../types/inventory.ts';
import {
  MAX_QUANTITY,
  applyTransactionToBalance,
  formatDisplayDate,
  getFuelLabel,
  getRecentTransactions,
  getTodayDateString,
  getUnitLabel,
} from '../utils/inventoryEngine.ts';
import { BalanceSnapshotBox } from './BalanceSnapshotBox.tsx';

interface IncomingPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  onAddTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const IncomingPage: React.FC<IncomingPageProps> = ({
  balances,
  transactions,
  onAddTransaction,
}) => {
  const [date, setDate] = useState(getTodayDateString());
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [unit, setUnit] = useState<IncomingUnit>('barrel');
  const [quantityStr, setQuantityStr] = useState('1');
  const [party, setParty] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const qty = Number(quantityStr);
  const isValidQty = Number.isInteger(qty) && qty > 0 && qty <= MAX_QUANTITY;
  const currentBalance = balances[fuelType];
  const preview = isValidQty
    ? applyTransactionToBalance(currentBalance, {
        type: 'incoming',
        fuelType,
        unit,
        quantity: qty,
        date,
      })
    : null;

  const recentIncoming = useMemo(
    () => getRecentTransactions(transactions, 8, 'incoming'),
    [transactions]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (!date) {
      setFeedback({ type: 'error', message: 'ရက်စွဲ ရွေးချယ်ပေးပါ။' });
      return;
    }
    if (!isValidQty) {
      setFeedback({ type: 'error', message: 'အရေအတွက်သည် ၁ နှင့်အထက် ကိန်းပြည့်ဖြစ်ရပါမည်။' });
      return;
    }
    if (!party.trim()) {
      setFeedback({ type: 'error', message: 'ပို့ဆောင်သူအမည် ထည့်သွင်းပေးပါ။' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAddTransaction({
        type: 'incoming',
        date,
        fuelType,
        unit,
        quantity: qty,
        party: party.trim(),
        note: note.trim(),
      });

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `${getFuelLabel(fuelType)} ${qty} ${getUnitLabel('incoming', unit)} ဆီအဝင်စာရင်း သိမ်းဆည်းပြီးပါပြီ။`,
        });
        setQuantityStr('1');
        setNote('');
      } else {
        setFeedback({ type: 'error', message: res.error || 'သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <ArrowDownCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ဆီအဝင်စာရင်း သွင်းရန်</h2>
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
              <div>
                <label htmlFor="in-date" className="block text-sm font-semibold text-slate-700">
                  ရက်စွဲ
                </label>
                <input
                  id="in-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-700">ဆီအမျိုးအစား</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(['petrol', 'diesel'] as FuelType[]).map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => setFuelType(ft)}
                      className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-semibold text-slate-700">ပီပါ / ပုံး</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUnit('barrel')}
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                      unit === 'barrel'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ပီပါ
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('can')}
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                      unit === 'can'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ပုံး
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="in-qty" className="block text-sm font-semibold text-slate-700">
                  အရေအတွက် ({unit === 'barrel' ? 'ပီပါလုံးရေ' : 'ပုံးအရေအတွက်'})
                </label>
                <input
                  id="in-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={quantityStr}
                  onChange={(e) => setQuantityStr(e.target.value)}
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="in-party" className="block text-sm font-semibold text-slate-700">
                ပို့ဆောင်သူ
              </label>
              <input
                id="in-party"
                type="text"
                value={party}
                onChange={(e) => setParty(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                required
              />
            </div>

            <div>
              <label htmlFor="in-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက်
              </label>
              <textarea
                id="in-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="မထည့်လည်းရသည်"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowDownCircle className="h-5 w-5" />
              <span>{submitting ? 'သိမ်းဆည်းနေပါသည်...' : 'ဆီအဝင်စာရင်း သိမ်းဆည်းမည်'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
