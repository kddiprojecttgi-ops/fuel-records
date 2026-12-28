import React, { useState } from 'react';
import { ArrowDownCircle, CheckCircle2 } from 'lucide-react';
import type { AllBalances, FuelType, IncomingUnit, Transaction } from '../types/inventory.ts';
import {
  applyTransactionToBalance,
  formatDisplayDate,
  getFuelLabel,
  getTodayDateString,
  getUnitLabel,
  sortTransactionsNewestFirst,
} from '../utils/inventoryEngine.ts';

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
  const isValidQty = Number.isInteger(qty) && qty > 0;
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

  const recentIncoming = sortTransactionsNewestFirst(
    transactions.filter((t) => t.type === 'incoming')
  ).slice(0, 8);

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
              <p className="text-xs text-slate-500">
                လာပို့သော ဓာတ်ဆီ / ဒီဇယ် ပီပါနှင့် ပုံးအဝင်များကို မှတ်တမ်းတင်ပါ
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
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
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
                    ပီပါ (၇ ပုံးစာ)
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
                    ပုံးသီးသန့်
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
                placeholder="ဥပမာ - ရန်ကုန်ပင်မဆီဖြန့်ဖြူးရေး / ဦးမောင်မောင်"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                required
              />
            </div>

            <div>
              <label htmlFor="in-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက် (မထည့်လည်းရသည်)
              </label>
              <textarea
                id="in-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="လိုအပ်သော မှတ်ချက်များ ထည့်သွင်းနိုင်ပါသည်"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-emerald-700"
            >
              <ArrowDownCircle className="h-5 w-5" />
              <span>ဆီအဝင်စာရင်း သိမ်းဆည်းမည်</span>
            </button>
          </div>
        </form>

        {/* Live Balance Preview */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900">
              {getFuelLabel(fuelType)} လက်ကျန် ကြိုတင်တွက်ချက်မှု
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              သိမ်းဆည်းလိုက်ပါက လက်ကျန်စာရင်း အလိုအလျောက် တိုးလာမည်ဖြစ်ပါသည်
            </p>

            <div className="mt-5 space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold text-slate-500">လက်ရှိလက်ကျန်</div>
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

              {preview?.ok && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="text-xs font-semibold text-emerald-800">
                    သိမ်းဆည်းပြီးနောက် လက်ကျန် (+{qty} {unit === 'barrel' ? 'ပီပါ' : 'ပုံး'})
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-xs text-emerald-700">ပီပါအပြည့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-emerald-900">
                        {preview.balance.fullBarrels}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-emerald-700">ပီပါအဖွင့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-emerald-900">
                        {preview.balance.openBarrelRemaining}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-emerald-700">ပုံးသီးသန့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-emerald-900">
                        {preview.balance.looseCans}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Incoming Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">မကြာသေးမီက ဆီအဝင်စာရင်းများ</h3>
        </div>
        {recentIncoming.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            ဆီအဝင်မှတ်တမ်း မရှိသေးပါ။
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">ရက်စွဲ</th>
                  <th className="px-5 py-3">ဆီအမျိုးအစား</th>
                  <th className="px-5 py-3">ပီပါ / ပုံး</th>
                  <th className="px-5 py-3 text-right">အရေအတွက်</th>
                  <th className="px-5 py-3">ပို့ဆောင်သူ</th>
                  <th className="px-5 py-3">မှတ်ချက်</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentIncoming.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                      {getFuelLabel(tx.fuelType)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-emerald-700 font-medium">
                      {getUnitLabel('incoming', tx.unit)}
                    </td>
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold text-emerald-700">
                      +{tx.quantity}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{tx.party || '-'}</td>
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
