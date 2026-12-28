import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowUpCircle, CheckCircle2 } from 'lucide-react';
import type { AllBalances, FuelType, OutgoingUnit, Transaction } from '../types/inventory.ts';
import {
  MAX_QUANTITY,
  applyTransactionToBalance,
  formatDisplayDate,
  formatQuantityNumber,
  getFuelLabel,
  getRecentTransactions,
  getTodayDateString,
  getTotalBarrelCans,
  getUnitLabel,
  isHalfStepPositive,
  roundHalf,
} from '../utils/inventoryEngine.ts';
import { BalanceSnapshotBox } from './BalanceSnapshotBox.tsx';

interface OutgoingPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  onAddTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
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
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const qty = Number(quantityStr);
  const allowsHalfCan = unit !== 'full_barrel';
  const isValidQty = allowsHalfCan
    ? isHalfStepPositive(qty) && qty <= MAX_QUANTITY
    : Number.isInteger(qty) && qty > 0 && qty <= MAX_QUANTITY;
  const normalizedQty = isValidQty ? roundHalf(qty) : qty;
  const currentBalance = balances[fuelType];
  const barrelTotalCans = getTotalBarrelCans(currentBalance);

  const handleSelectUnit = (nextUnit: OutgoingUnit) => {
    setUnit(nextUnit);
    if (nextUnit === 'full_barrel') {
      const parsed = Number(quantityStr);
      if (!Number.isInteger(parsed) || parsed < 1) {
        setQuantityStr(String(Math.max(1, Math.round(parsed || 1))));
      }
    }
  };

  const preview = isValidQty
    ? applyTransactionToBalance(currentBalance, {
        type: 'outgoing',
        fuelType,
        unit,
        quantity: normalizedQty,
        date,
      })
    : null;

  const recentOutgoing = useMemo(
    () => getRecentTransactions(transactions, 8, 'outgoing'),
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
      setFeedback({
        type: 'error',
        message: allowsHalfCan
          ? 'အရေအတွက်သည် 0.5 (ပုံးတစ်ဝက်) သို့မဟုတ် 0.5 စီတိုးသော ပမာဏ ဖြစ်ရပါမည်။'
          : 'ပီပါအပြည့် ထုတ်ယူရာတွင် အရေအတွက်သည် ၁ နှင့်အထက် ကိန်းပြည့်ဖြစ်ရပါမည်။',
      });
      return;
    }
    if (!party.trim()) {
      setFeedback({ type: 'error', message: 'သုံးစွဲသူ / ဌာန အမည် ထည့်သွင်းပေးပါ။' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAddTransaction({
        type: 'outgoing',
        date,
        fuelType,
        unit,
        quantity: normalizedQty,
        party: party.trim(),
        note: note.trim(),
      });

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `${getFuelLabel(fuelType)} ${formatQuantityNumber(normalizedQty)} (${getUnitLabel('outgoing', unit)}) ဆီအထွက်စာရင်း သိမ်းဆည်းပြီးပါပြီ။`,
        });
        setQuantityStr('1');
        setNote('');
      } else {
        setFeedback({ type: 'error', message: res.error || 'လက်ကျန် မလုံလောက်ပါ။' });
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
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700">
              <ArrowUpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ဆီအထွက်စာရင်း သွင်းရန်</h2>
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
                ထုတ်ယူမည့်ဆီ
              </span>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => handleSelectUnit('full_barrel')}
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
                  onClick={() => handleSelectUnit('open_barrel')}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    unit === 'open_barrel'
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold">ပုံးအဖွင့် (ပီပါမှ)</span>
                  <span className="font-mono-num mt-1 text-xs text-slate-500">
                    အဖွင့် {formatQuantityNumber(currentBalance.openBarrelRemaining)} · စုစုပေါင်း{' '}
                    {formatQuantityNumber(barrelTotalCans)} ပုံး
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectUnit('loose_can')}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    unit === 'loose_can'
                      ? 'border-red-600 bg-red-50 text-red-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold">ပုံးသီးသန့်</span>
                  <span className="font-mono-num mt-1 text-xs text-slate-500">
                    လက်ကျန် - {formatQuantityNumber(currentBalance.looseCans)} ပုံး
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="out-qty" className="block text-sm font-semibold text-slate-700">
                  အရေအတွက် ({unit === 'full_barrel' ? 'ပီပါလုံးရေ' : 'ပုံးအရေအတွက် · 0.5 ရွေးနိုင်'})
                </label>
                <input
                  id="out-qty"
                  type="number"
                  min={allowsHalfCan ? 0.5 : 1}
                  step={allowsHalfCan ? 0.5 : 1}
                  inputMode={allowsHalfCan ? 'decimal' : 'numeric'}
                  value={quantityStr}
                  onChange={(e) => setQuantityStr(e.target.value)}
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
                {allowsHalfCan && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { value: '0.5', label: '0.5' },
                      { value: '1', label: ' 1 ' },
                      { value: '1.5', label: '1.5' },
                      { value: '2', label: ' 2 ' },
										  { value: '2.5', label: '2.5' },
                      { value: '3', label: ' 3 ' },
										  { value: '3.5', label: '3.5' },
                      { value: '4', label: ' 4 ' },
                    ].map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setQuantityStr(preset.value)}
                        className={`font-mono-num min-h-[34px] rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          quantityStr.trim() === preset.value
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-red-50 hover:text-red-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="out-party" className="block text-sm font-semibold text-slate-700">
                  သုံးစွဲသူ
                </label>
                <input
                  id="out-party"
                  type="text"
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  placeholder="ကားနံပါတ်"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="out-note" className="block text-sm font-semibold text-slate-700">
                မှတ်ချက်
              </label>
              <textarea
                id="out-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="မထည့်လည်းရသည်"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || Boolean(preview && !preview.ok)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <ArrowUpCircle className="h-5 w-5" />
              <span>{submitting ? 'သိမ်းဆည်းနေပါသည်...' : 'ဆီအထွက်စာရင်း သိမ်းဆည်းမည်'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
