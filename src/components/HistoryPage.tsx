import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  Edit3,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FuelType,
  IncomingUnit,
  OutgoingUnit,
  Transaction,
  TransactionType,
} from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  MAX_QUANTITY,
  formatDisplayDate,
  formatQuantityNumber,
  getFuelLabel,
  getTransactionTypeLabel,
  getUnitLabel,
  isHalfStepPositive,
  roundHalf,
  sortTransactionsNewestFirst,
} from '../utils/inventoryEngine.ts';
import { downloadTransactionsCsv } from '../utils/csvExport.ts';

interface HistoryPageProps {
  transactions: Transaction[];
  onUpdateTransaction: (tx: Transaction) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTransaction: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  transactions,
  onUpdateTransaction,
  onDeleteTransaction,
}) => {
  const [activeTab, setActiveTab] = useState<TransactionType>('incoming');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelType>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editQuantityStr, setEditQuantityStr] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [visibleCount, setVisibleCount] = useState(50);

  useEffect(() => {
    setVisibleCount(50);
  }, [activeTab, fuelFilter, startDate, endDate, searchQuery]);

  const counts = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;
    let transfer = 0;
    for (const tx of transactions) {
      if (tx.type === 'incoming') incoming++;
      else if (tx.type === 'outgoing') outgoing++;
      else transfer++;
    }
    return { incoming, outgoing, transfer };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (tx.type !== activeTab) return false;
      if (fuelFilter !== 'all' && tx.fuelType !== fuelFilter) return false;
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      if (q) {
        const hay = `${tx.party} ${tx.note} ${getFuelLabel(tx.fuelType)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortTransactionsNewestFirst(list);
  }, [transactions, activeTab, fuelFilter, startDate, endDate, searchQuery]);

  const handleResetFilters = () => {
    setFuelFilter('all');
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx || busy) return;
    setEditError(null);

    if (!editingTx.date) {
      setEditError('ရက်စွဲ ရွေးချယ်ပေးပါ။');
      return;
    }
    const editQty = Number(editQuantityStr);
    const editAllowsHalf =
      editingTx.type === 'outgoing' &&
      (editingTx.unit === 'open_barrel' || editingTx.unit === 'loose_can');

    if (editAllowsHalf) {
      if (!isHalfStepPositive(editQty) || editQty > MAX_QUANTITY) {
        setEditError('အရေအတွက်သည် 0.5 (ပုံးတစ်ဝက်) သို့မဟုတ် 0.5 စီတိုးသော ပမာဏ ဖြစ်ရပါမည်။');
        return;
      }
    } else if (!Number.isSafeInteger(editQty) || editQty <= 0 || editQty > MAX_QUANTITY) {
      setEditError('အရေအတွက်သည် ၁ နှင့်အထက် ကိန်းပြည့်ဖြစ်ရပါမည်။');
      return;
    }
    if (editingTx.type === 'transfer' && editQty > BARREL_TO_CAN) {
      setEditError('ပီပါမှ ပုံးသို့ တစ်ကြိမ်လျှင် ၁ မှ ၇ ပုံးအတွင်းသာ ပြောင်းထည့်နိုင်ပါသည်။');
      return;
    }
    if (editingTx.type === 'incoming' && !editingTx.party.trim()) {
      setEditError('ပို့ဆောင်သူအမည် ထည့်သွင်းပေးပါ။');
      return;
    }
    if (editingTx.type === 'outgoing' && !editingTx.party.trim()) {
      setEditError('သုံးစွဲသူ / ဌာန အမည် ထည့်သွင်းပေးပါ။');
      return;
    }

    setBusy(true);
    try {
      const res = await onUpdateTransaction({
        ...editingTx,
        quantity: roundHalf(editQty),
        party: editingTx.party.trim(),
        note: editingTx.note.trim(),
      });

      if (res.ok) {
        setEditingTx(null);
      } else {
        setEditError(res.error || 'ပြင်ဆင်မှု မအောင်မြင်ပါ။');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx || busy) return;
    setDeleteError(null);
    setBusy(true);
    try {
      const res = await onDeleteTransaction(deletingTx.id);
      if (res.ok) {
        setDeletingTx(null);
      } else {
        setDeleteError(res.error || 'ဖျက်သိမ်း၍ မရနိုင်ပါ။');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab('incoming')}
              className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'incoming'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              ဆီအဝင်စာရင်း ({counts.incoming})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('outgoing')}
              className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'outgoing'
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              ဆီအထွက်စာရင်း ({counts.outgoing})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transfer')}
              className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'transfer'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              ပီပါမှ ပုံးပြောင်းထည့်စာရင်း ({counts.transfer})
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadTransactionsCsv(
                `fuel-history-${activeTab}.csv`,
                filteredTransactions,
                undefined,
                getTransactionTypeLabel(activeTab)
              )
            }
            disabled={filteredTransactions.length === 0}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>CSV ထုတ်ယူရန်</span>
          </button>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="အမည်၊ ဌာန၊ မှတ်ချက်ဖြင့် ရှာဖွေရန်..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <select
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value as 'all' | FuelType)}
              aria-label="ဆီအမျိုးအစားစစ်ထုတ်ရန်"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">ဆီအမျိုးအစား အားလုံး</option>
              <option value="petrol">ဓာတ်ဆီ</option>
              <option value="diesel">ဒီဇယ်</option>
            </select>
          </div>

          <div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="စတင်ရက်စွဲ"
              className="font-mono-num min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="ပြီးဆုံးရက်စွဲ"
              className="font-mono-num min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleResetFilters}
              title="စစ်ထုတ်မှုပြန်လည်စတင်ရန်"
              className="flex min-h-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            သတ်မှတ်ထားသော စစ်ထုတ်ချက်နှင့် ကိုက်ညီသော စာရင်းမှတ်တမ်း မရှိပါ။
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">ရက်စွဲ</th>
                  <th className="px-5 py-3.5">ဆီအမျိုးအစား</th>
                  <th className="px-5 py-3.5">ယူနစ်</th>
                  <th className="px-5 py-3.5 text-right">အရေအတွက်</th>
                  {activeTab !== 'transfer' && (
                    <th className="px-5 py-3.5">
                      {activeTab === 'incoming' ? 'ပို့ဆောင်သူ' : 'သုံးစွဲသူ / ဌာန'}
                    </th>
                  )}
                  <th className="px-5 py-3.5">မှတ်ချက်</th>
                  <th className="px-5 py-3.5 text-right">လုပ်ဆောင်ချက်</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.slice(0, visibleCount).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                      {getFuelLabel(tx.fuelType)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {getUnitLabel(tx.type, tx.unit)}
                    </td>
                    <td
                      className={`font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold ${
                        tx.type === 'incoming'
                          ? 'text-emerald-700'
                          : tx.type === 'outgoing'
                            ? 'text-red-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {tx.type === 'incoming' ? '+' : tx.type === 'outgoing' ? '-' : ''}
                      {formatQuantityNumber(tx.quantity)}
                    </td>
                    {activeTab !== 'transfer' && (
                      <td className="px-5 py-3.5 text-slate-700">{tx.party || '-'}</td>
                    )}
                    <td className="max-w-xs truncate px-5 py-3.5 text-slate-500">
                      {tx.note || '-'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditError(null);
                            setEditQuantityStr(formatQuantityNumber(tx.quantity));
                            setEditingTx({ ...tx });
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>ပြင်ဆင်</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeletingTx(tx);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>ဖျက်ရန်</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredTransactions.length > visibleCount && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
                <span>
                  စုစုပေါင်း {filteredTransactions.length} ခုအနက် {visibleCount} ခု ပြသထားပါသည်
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 50)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    နောက်ထပ် ၅၀ ခု ကြည့်ရန်
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredTransactions.length)}
                    className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
                  >
                    အားလုံးကြည့်ရန်
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-lg font-bold text-slate-900">
                {getTransactionTypeLabel(editingTx.type)} ပြင်ဆင်ရန်
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                aria-label="ပိတ်ရန်"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">ရက်စွဲ</label>
                  <input
                    type="date"
                    value={editingTx.date}
                    onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                    className="font-mono-num mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">ဆီအမျိုးအစား</label>
                  <select
                    value={editingTx.fuelType}
                    onChange={(e) =>
                      setEditingTx({ ...editingTx, fuelType: e.target.value as FuelType })
                    }
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="petrol">ဓာတ်ဆီ</option>
                    <option value="diesel">ဒီဇယ်</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">ယူနစ်</label>
                  {editingTx.type === 'incoming' ? (
                    <select
                      value={editingTx.unit}
                      onChange={(e) =>
                        setEditingTx({ ...editingTx, unit: e.target.value as IncomingUnit })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="barrel">ပီပါ</option>
                      <option value="can">ပုံး</option>
                    </select>
                  ) : editingTx.type === 'outgoing' ? (
                    <select
                      value={editingTx.unit}
                      onChange={(e) => {
                        const nextUnit = e.target.value as OutgoingUnit;
                        if (nextUnit === 'full_barrel') {
                          const parsed = Number(editQuantityStr);
                          const snapped = String(Math.max(1, Math.round(parsed || 1)));
                          setEditQuantityStr(snapped);
                          setEditingTx({ ...editingTx, unit: nextUnit, quantity: Number(snapped) });
                        } else {
                          setEditingTx({ ...editingTx, unit: nextUnit });
                        }
                      }}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="full_barrel">ပီပါအပြည့်</option>
                      <option value="open_barrel">ပုံးအဖွင့် (ပီပါမှ)</option>
                      <option value="loose_can">ပုံးသီးသန့်</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      value="ပုံး (၁ မှ ၇ ပုံး)"
                      disabled
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    အရေအတွက်
                    {editingTx.type === 'outgoing' && editingTx.unit !== 'full_barrel'
                      ? ' (0.5 စီတိုးနိုင်)'
                      : ''}
                  </label>
                  <input
                    type="number"
                    min={
                      editingTx.type === 'outgoing' && editingTx.unit !== 'full_barrel' ? 0.5 : 1
                    }
                    max={editingTx.type === 'transfer' ? BARREL_TO_CAN : undefined}
                    step={
                      editingTx.type === 'outgoing' && editingTx.unit !== 'full_barrel' ? 0.5 : 1
                    }
                    inputMode={
                      editingTx.type === 'outgoing' && editingTx.unit !== 'full_barrel'
                        ? 'decimal'
                        : 'numeric'
                    }
                    value={editQuantityStr}
                    onChange={(e) => setEditQuantityStr(e.target.value)}
                    className="font-mono-num mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
                    required
                  />
                  {editingTx.type === 'outgoing' && editingTx.unit !== 'full_barrel' && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[0.5, 1, 1.5, 2].map((val) => {
                        const valStr = String(val);
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setEditQuantityStr(valStr)}
                            className={`font-mono-num rounded border px-2 py-0.5 text-xs font-semibold ${
                              editQuantityStr.trim() === valStr
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {val === 0.5 ? '0.5 (တစ်ဝက်)' : `${val} ပုံး`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {editingTx.type !== 'transfer' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {editingTx.type === 'incoming' ? 'ပို့ဆောင်သူ' : 'သုံးစွဲသူ / ဌာန'}
                  </label>
                  <input
                    type="text"
                    value={editingTx.party}
                    onChange={(e) => setEditingTx({ ...editingTx, party: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">မှတ်ချက်</label>
                <textarea
                  rows={2}
                  value={editingTx.note}
                  onChange={(e) => setEditingTx({ ...editingTx, note: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditingTx(null)}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  မလုပ်တော့ပါ
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[42px] rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? 'သိမ်းဆည်းနေပါသည်...' : 'ပြင်ဆင်သိမ်းဆည်းမည်'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <h3 className="text-lg font-bold text-slate-900">စာရင်းဖျက်သိမ်းရန် အတည်ပြုပါ</h3>
            <p className="mt-2 text-sm text-slate-600">
              {formatDisplayDate(deletingTx.date)} ရက်စွဲပါ{' '}
              <strong>
                {getFuelLabel(deletingTx.fuelType)} {formatQuantityNumber(deletingTx.quantity)}{' '}
                {getUnitLabel(deletingTx.type, deletingTx.unit)}
              </strong>{' '}
              ({getTransactionTypeLabel(deletingTx.type)}) ကို ဖျက်သိမ်းမည်လား။ ဖျက်ပြီးပါက လက်ကျန်စာရင်းအားလုံး အလိုအလျောက် ပြန်လည်တွက်ချက်ပါမည်။
            </p>

            {deleteError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeletingTx(null)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                မဖျက်တော့ပါ
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="min-h-[42px] rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'ဖျက်သိမ်းနေပါသည်...' : 'အတည်ပြု ဖျက်သိမ်းမည်'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
