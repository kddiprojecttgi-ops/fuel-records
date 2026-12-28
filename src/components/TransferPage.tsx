import React, { useState } from 'react';
import { AlertCircle, ArrowLeftRight, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import type { AllBalances, FuelType, Transaction } from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  formatDisplayDate,
  getFuelLabel,
  getTodayDateString,
  getTotalEquivalentCans,
  previewTransfer,
  sortTransactionsNewestFirst,
} from '../utils/inventoryEngine.ts';

interface TransferPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  onAddTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const TransferPage: React.FC<TransferPageProps> = ({
  balances,
  transactions,
  onAddTransaction,
}) => {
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

  const recentTransfers = sortTransactionsNewestFirst(
    transactions.filter((t) => t.type === 'transfer')
  ).slice(0, 8);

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
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ပီပါမှ ပုံးသို့ ပြောင်းထည့်ခြင်း</h2>
              <p className="text-xs text-slate-500">
                ပီပါ ၁ လုံး = ပုံး {BARREL_TO_CAN} ပုံး · အဖွင့်ပီပါရှိလျှင် အရင်အသုံးပြုပါမည်
              </p>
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
                <label htmlFor="tr-date" className="block text-sm font-semibold text-slate-700">
                  ရက်စွဲ
                </label>
                <input
                  id="tr-date"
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

            <div>
              <span className="block text-sm font-semibold text-slate-700">
                ပြောင်းထည့်မည့် ပုံးအရေအတွက် (၁ မှ ၇ ပုံးအထိ)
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
              <p className="mt-2 text-xs text-slate-500">
                ရွေးချယ်ထားသည့် ပမာဏ - <strong className="text-blue-700">{cans} ပုံး</strong>
              </p>
            </div>

            <div>
              <label htmlFor="tr-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက် (မထည့်လည်းရသည်)
              </label>
              <textarea
                id="tr-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ဥပမာ - နေ့စဉ်အသုံးပြုရန် ပုံးသီးသန့်ထဲသို့ ခွဲထည့်"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>
                ပီပါမှ ပုံးသို့ ပြောင်းထည့်ခြင်းကို ဆီအဝင်၊ ဆီအထွက်အဖြစ် မတွက်ပါ။ စုစုပေါင်းဆီပမာဏ မပြောင်းလဲဘဲ ({getTotalEquivalentCans(currentBalance)} ပုံး) ပီပါနှင့် ပုံးသီးသန့်အကြားသာ ပြောင်းလဲပါမည်။
              </span>
            </div>

            <button
              type="submit"
              disabled={!preview.ok}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <ArrowLeftRight className="h-5 w-5" />
              <span>ပုံးသီးသန့်သို့ ပြောင်းထည့်မည်</span>
            </button>
          </div>
        </form>

        {/* Live After-Transfer Preview */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900">
              ပြောင်းထည့်ပြီးနောက် လက်ကျန် ({getFuelLabel(fuelType)})
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {currentBalance.openBarrelRemaining > 0
                ? `လက်ရှိ အဖွင့်ပီပါ (${currentBalance.openBarrelRemaining} ပုံးစာကျန်) ကို ဦးစားပေး အသုံးပြုပါမည်`
                : 'အဖွင့်ပီပါ မရှိသေးပါသဖြင့် ပီပါအပြည့် ၁ လုံးကို ဖွင့်၍ ပြောင်းထည့်ပါမည်'}
            </p>

            <div className="mt-5 space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold text-slate-500">ပြောင်းထည့်မီ လက်ရှိလက်ကျန်</div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xs text-slate-500">ပီပါအပြည့်</div>
                    <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                      {currentBalance.fullBarrels}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">ပီပါအဖွင့်</div>
                    <div className="font-mono-num mt-1 text-lg font-bold text-blue-700">
                      {currentBalance.openBarrelRemaining}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">ပုံးသီးသန့်</div>
                    <div className="font-mono-num mt-1 text-lg font-bold text-slate-900">
                      {currentBalance.looseCans}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-center text-blue-600">
                <ArrowRight className="h-5 w-5 rotate-90" />
              </div>

              {preview.ok ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4">
                  <div className="text-xs font-semibold text-blue-900">
                    ပြောင်းထည့်ပြီးနောက် လက်ကျန် ({cans} ပုံး ပြောင်းထည့်ပြီး)
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-xs text-blue-700">ပီပါအပြည့်</div>
                      <div className="font-mono-num mt-1 text-xl font-bold text-blue-950">
                        {preview.balance.fullBarrels}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-blue-700">ပီပါအဖွင့်</div>
                      <div className="font-mono-num mt-1 text-xl font-bold text-blue-700">
                        {preview.balance.openBarrelRemaining}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-blue-700">ပုံးသီးသန့်</div>
                      <div className="font-mono-num mt-1 text-xl font-bold text-blue-950">
                        {preview.balance.looseCans}
                      </div>
                    </div>
                  </div>
                  {currentBalance.openBarrelRemaining > 0 &&
                    preview.balance.openBarrelRemaining === 0 && (
                      <div className="mt-3 border-t border-blue-200 pt-2.5 text-xs font-medium text-blue-900">
                        အဖွင့်ပီပါ ၇ ပုံးပြည့်သွားသဖြင့် ပီပါအဖွင့်စာရင်းမှ အလိုအလျောက် ပယ်ဖျက်ပြီး ပုံးသီးသန့်ထဲသို့ ထည့်သွင်းပေးပါမည်။
                      </div>
                    )}
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <span>{preview.error}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transfers */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">မကြာသေးမီက ပီပါမှ ပုံးပြောင်းထည့်စာရင်းများ</h3>
        </div>
        {recentTransfers.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            ပီပါမှ ပုံးပြောင်းထည့်မှတ်တမ်း မရှိသေးပါ။
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">ရက်စွဲ</th>
                  <th className="px-5 py-3">ဆီအမျိုးအစား</th>
                  <th className="px-5 py-3 text-right">ပြောင်းထည့်ပုံးအရေအတွက်</th>
                  <th className="px-5 py-3">မှတ်ချက်</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransfers.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                      {getFuelLabel(tx.fuelType)}
                    </td>
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold text-blue-700">
                      {tx.quantity} ပုံး
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{tx.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
