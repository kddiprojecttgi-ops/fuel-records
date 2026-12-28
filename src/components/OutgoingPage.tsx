import React, { useState } from 'react';
import { AlertCircle, ArrowUpCircle, CheckCircle2 } from 'lucide-react';
import type { AllBalances, FuelType, OutgoingUnit, Transaction } from '../types/inventory.ts';
import {
  applyTransactionToBalance,
  formatDisplayDate,
  getFuelLabel,
  getTodayDateString,
  getTotalBarrelCans,
  getUnitLabel,
  sortTransactionsNewestFirst,
} from '../utils/inventoryEngine.ts';

interface OutgoingPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => { ok: boolean; error?: string };
}

export const OutgoingPage: React.FC<OutgoingPageProps> = ({
  balances,
  transactions,
  onAddTransaction,
}) => {
  const [date, setDate] = useState(getTodayDateString());
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [unit, setUnit] = useState<OutgoingUnit>('loose_can');
  const [quantityStr, setQuantityStr] = useState('1');
  const [party, setParty] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const qty = Number(quantityStr);
  const isValidQty = Number.isInteger(qty) && qty > 0;
  const currentBalance = balances[fuelType];
  const barrelTotalCans = getTotalBarrelCans(currentBalance);

  const preview = isValidQty
    ? applyTransactionToBalance(currentBalance, {
        type: 'outgoing',
        fuelType,
        unit,
        quantity: qty,
        date,
      })
    : null;

  const recentOutgoing = sortTransactionsNewestFirst(
    transactions.filter((t) => t.type === 'outgoing')
  ).slice(0, 8);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
      setFeedback({ type: 'error', message: 'သုံးစွဲသူ / ဌာန အမည် ထည့်သွင်းပေးပါ။' });
      return;
    }
    if (!reason.trim()) {
      setFeedback({ type: 'error', message: 'အသုံးပြုရသည့်အကြောင်းရင်း ထည့်သွင်းပေးပါ။' });
      return;
    }

    const res = onAddTransaction({
      type: 'outgoing',
      date,
      fuelType,
      unit,
      quantity: qty,
      party: party.trim(),
      reason: reason.trim(),
      note: note.trim(),
    });

    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `${getFuelLabel(fuelType)} ${qty} (${getUnitLabel('outgoing', unit)}) ဆီအထွက်စာရင်း သိမ်းဆည်းပြီးပါပြီ။`,
      });
      setQuantityStr('1');
      setNote('');
    } else {
      setFeedback({ type: 'error', message: res.error || 'လက်ကျန် မလုံလောက်ပါ။' });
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
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700">
              <ArrowUpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ဆီအထွက်စာရင်း သွင်းရန်</h2>
              <p className="text-xs text-slate-500">
                သုံးစွဲသောဆီကို မှတ်တမ်းတင်ပါ (လက်ကျန်ထက် ပိုသုံးခွင့်မပြုပါ)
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
                <label htmlFor="out-date" className="block text-sm font-semibold text-slate-700">
                  ရက်စွဲ
                </label>
                <input
                  id="out-date"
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
                ထုတ်ယူမည့် ပီပါ / ပုံး အမျိုးအစား
              </span>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setUnit('full_barrel')}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    unit === 'full_barrel'
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold">ပီပါအပြည့်</span>
                  <span className="font-mono-num mt-1 text-xs text-slate-500">
                    လက်ကျန် - {currentBalance.fullBarrels} လုံး
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setUnit('open_barrel')}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    unit === 'open_barrel'
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold">ပုံးအဖွင့် (ပီပါမှ)</span>
                  <span className="font-mono-num mt-1 text-xs text-slate-500">
                    အဖွင့် {currentBalance.openBarrelRemaining} · စုစုပေါင်း {barrelTotalCans} ပုံး
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setUnit('loose_can')}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    unit === 'loose_can'
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold">ပုံးသီးသန့်</span>
                  <span className="font-mono-num mt-1 text-xs text-slate-500">
                    လက်ကျန် - {currentBalance.looseCans} ပုံး
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="out-qty" className="block text-sm font-semibold text-slate-700">
                  အရေအတွက် ({unit === 'full_barrel' ? 'ပီပါလုံးရေ' : 'ပုံးအရေအတွက်'})
                </label>
                <input
                  id="out-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={quantityStr}
                  onChange={(e) => setQuantityStr(e.target.value)}
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>

              <div>
                <label htmlFor="out-party" className="block text-sm font-semibold text-slate-700">
                  သုံးစွဲသူ / ဌာန
                </label>
                <input
                  id="out-party"
                  type="text"
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  placeholder="ဥပမာ - ယာဉ်မောင်းဌာန / မီးစက်ဌာန"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="out-reason" className="block text-sm font-semibold text-slate-700">
                အသုံးပြုရသည့်အကြောင်းရင်း
              </label>
              <input
                id="out-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="ဥပမာ - ကုန်တင်ယာဉ် ခရီးစဉ်သုံး / မီးစက်မောင်းနှင်ရန်"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                required
              />
            </div>

            <div>
              <label htmlFor="out-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက် (မထည့်လည်းရသည်)
              </label>
              <textarea
                id="out-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="လိုအပ်သော မှတ်ချက်များ ထည့်သွင်းနိုင်ပါသည်"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={Boolean(preview && !preview.ok)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <ArrowUpCircle className="h-5 w-5" />
              <span>ဆီအထွက်စာရင်း သိမ်းဆည်းမည်</span>
            </button>
          </div>
        </form>

        {/* Live Balance & Stock Check */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900">
              {getFuelLabel(fuelType)} လက်ကျန်စစ်ဆေးချက်
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              သိမ်းဆည်းပြီးနောက် ကျန်ရှိမည့် ပမာဏကို ကြိုတင်စစ်ဆေးနိုင်ပါသည်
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

              {preview && preview.ok && (
                <div className="rounded-lg border border-orange-200 bg-orange-50/70 p-4">
                  <div className="text-xs font-semibold text-orange-900">
                    ထုတ်ယူပြီးနောက် ကျန်ရှိမည့်လက်ကျန်
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-xs text-orange-800">ပီပါအပြည့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-orange-950">
                        {preview.balance.fullBarrels}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-orange-800">ပီပါအဖွင့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-orange-950">
                        {preview.balance.openBarrelRemaining}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-orange-800">ပုံးသီးသန့်</div>
                      <div className="font-mono-num mt-1 text-lg font-bold text-orange-950">
                        {preview.balance.looseCans}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {preview && !preview.ok && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <span>{preview.error}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Outgoing Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">မကြာသေးမီက ဆီအထွက်စာရင်းများ</h3>
        </div>
        {recentOutgoing.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            ဆီအထွက်မှတ်တမ်း မရှိသေးပါ။
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">ရက်စွဲ</th>
                  <th className="px-5 py-3">ဆီအမျိုးအစား</th>
                  <th className="px-5 py-3">ထုတ်ယူသည့်ပုံစံ</th>
                  <th className="px-5 py-3 text-right">အရေအတွက်</th>
                  <th className="px-5 py-3">သုံးစွဲသူ / ဌာန</th>
                  <th className="px-5 py-3">အကြောင်းရင်း</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOutgoing.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                      {getFuelLabel(tx.fuelType)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium text-red-700">
                      {getUnitLabel('outgoing', tx.unit)}
                    </td>
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold text-red-700">
                      -{tx.quantity}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{tx.party || '-'}</td>
                    <td className="px-5 py-3.5 text-slate-600">{tx.reason || '-'}</td>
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
