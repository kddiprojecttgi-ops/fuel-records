import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AllBalances,
  AppSettings,
  FuelType,
  IncomingUnit,
  PageId,
  Transaction,
  TransactionUnit,
} from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  formatDisplayDate,
  formatQuantityNumber,
  getFuelLabel,
  getTransactionTypeLabel,
  getUnitLabel,
  roundHalf,
  sortTransactionsNewestFirst,
  validateTransactionFields,
} from '../utils/inventoryEngine.ts';
import { BalanceCard } from './BalanceCard.tsx';

interface DashboardPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  settings: AppSettings;
  onNavigate: (page: PageId) => void;
  onLoadSampleData: () => void;
  onUpdateTransaction: (tx: Transaction) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTransaction: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

const ROWS_PER_PAGE = 20;

function getPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const items: (number | 'ellipsis')[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) items.push('ellipsis');
  for (let p = windowStart; p <= windowEnd; p += 1) {
    items.push(p);
  }
  if (windowEnd < totalPages - 1) items.push('ellipsis');
  items.push(totalPages);

  return items;
}

function getTransactionTextColor(type: Transaction['type'], unit: TransactionUnit): string {
  if (type === 'incoming') {
    return unit === 'barrel' ? 'text-orange-600' : 'text-emerald-700';
  }
  if (type === 'outgoing') return 'text-red-700';
  return 'text-blue-700';
}

function getTransactionRowClass(type: Transaction['type'], unit: TransactionUnit): string {
  if (type === 'incoming') {
    return unit === 'barrel'
      ? 'text-orange-600 hover:bg-orange-50/60'
      : 'text-emerald-700 hover:bg-emerald-50/50';
  }
  if (type === 'outgoing') return 'text-red-700 hover:bg-red-50/50';
  return 'text-blue-700 hover:bg-blue-50/50';
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  balances,
  transactions,
  settings,
  onNavigate,
  onLoadSampleData,
  onUpdateTransaction,
  onDeleteTransaction,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [tableFeedback, setTableFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Edit modal state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editFuelType, setEditFuelType] = useState<FuelType>('petrol');
  const [editUnit, setEditUnit] = useState<TransactionUnit>('loose_can');
  const [editQuantity, setEditQuantity] = useState('');
  const [editParty, setEditParty] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete modal state
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const sortedTxs = useMemo(() => sortTransactionsNewestFirst(transactions), [transactions]);
  const totalPages = Math.max(1, Math.ceil(sortedTxs.length / ROWS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (!editingTx && !deletingTx) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingTx && !savingEdit) {
        setEditingTx(null);
        setEditError(null);
      } else if (deletingTx && !deletingBusy) {
        setDeletingTx(null);
        setDeleteError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingTx, savingEdit, deletingTx, deletingBusy]);

  const startIndex = (safePage - 1) * ROWS_PER_PAGE;
  const visibleTxs = sortedTxs.slice(startIndex, startIndex + ROWS_PER_PAGE);
  const startRow = sortedTxs.length === 0 ? 0 : startIndex + 1;
  const endRow = Math.min(startIndex + ROWS_PER_PAGE, sortedTxs.length);
  const paginationItems = useMemo(
    () => getPaginationItems(safePage, totalPages),
    [safePage, totalPages]
  );

  const openEditModal = (tx: Transaction) => {
    setTableFeedback(null);
    setEditError(null);
    setEditingTx(tx);
    setEditDate(tx.date);
    setEditFuelType(tx.fuelType);
    setEditUnit(tx.unit);
    setEditQuantity(formatQuantityNumber(tx.quantity));
    setEditParty(tx.party);
    setEditNote(tx.note);
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingTx(null);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx || savingEdit) return;
    setEditError(null);

    const validated = validateTransactionFields({
      type: editingTx.type,
      date: editDate,
      fuelType: editFuelType,
      unit: editUnit,
      quantity: Number(editQuantity),
      party: editingTx.type === 'transfer' ? '' : editParty,
      note: editNote,
    });

    if (!validated.ok) {
      setEditError(validated.error);
      return;
    }

    setSavingEdit(true);
    try {
      const res = await onUpdateTransaction({
        ...editingTx,
        ...validated.data,
        quantity: roundHalf(validated.data.quantity),
      });
      if (res.ok) {
        setEditingTx(null);
        setEditError(null);
        setTableFeedback({ type: 'success', message: 'စာရင်းမှတ်တမ်း ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ။' });
      } else {
        setEditError(res.error || 'ပြင်ဆင်မှု မအောင်မြင်ပါ။');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const openDeleteModal = (tx: Transaction) => {
    setTableFeedback(null);
    setDeleteError(null);
    setDeletingTx(tx);
  };

  const closeDeleteModal = () => {
    if (deletingBusy) return;
    setDeletingTx(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx || deletingBusy) return;
    setDeleteError(null);
    setDeletingBusy(true);
    try {
      const res = await onDeleteTransaction(deletingTx.id);
      if (res.ok) {
        setDeletingTx(null);
        setDeleteError(null);
        setTableFeedback({ type: 'success', message: 'စာရင်းမှတ်တမ်းကို ဖျက်သိမ်းပြီးပါပြီ။' });
      } else {
        setDeleteError(res.error || 'ဖျက်သိမ်း၍ မရနိုင်ပါ။');
      }
    } finally {
      setDeletingBusy(false);
    }
  };

  const editAllowsHalfCan =
    editingTx?.type === 'outgoing' && (editUnit === 'open_barrel' || editUnit === 'loose_can');

  return (
    <div className="space-y-6">
      {/* Quick Action Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">စာရင်းသွင်းရန်</h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => onNavigate('incoming')}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
          >
            <ArrowDownCircle className="h-4 w-4 shrink-0" />
            <span>ဆီအဝင်သွင်းရန်</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('outgoing')}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
          >
            <ArrowUpCircle className="h-4 w-4 shrink-0" />
            <span>ဆီအထွက်သွင်းရန်</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('transfer')}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
            <span>ပီပါမှ ပုံးပြောင်းထည့်ရန်</span>
          </button>
        </div>
      </div>

      {/* Petrol & Diesel Balances */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <BalanceCard
          fuelType="diesel"
          balance={balances.diesel}
          lowStockThresholdCans={settings.lowStockAlertCans.diesel}
        />
        <BalanceCard
          fuelType="petrol"
          balance={balances.petrol}
          lowStockThresholdCans={settings.lowStockAlertCans.petrol}
        />
      </div>

      {/* Recent Transactions */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">နောက်ဆုံးစာရင်းမှတ်တမ်းများ</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              အဝင်/အထွက်နှင့် ပြောင်းထည့်မှု မှတ်တမ်းအားလုံး (နောက်ဆုံးမှတ်တမ်းမှ စတင်ပြသထားသည်)
            </p>
          </div>
          {sortedTxs.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-orange-600">
                  <span className="h-2 w-2 rounded-full bg-orange-500" aria-hidden="true" />
                  <span>ပီပါအဝင်</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                  <span>ပုံးအဝင်</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-red-700">
                  <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden="true" />
                  <span>အထွက်</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-blue-700">
                  <span className="h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
                  <span>ပြောင်းထည့်</span>
                </span>
              </div>
              <span className="font-mono-num text-slate-600">စုစုပေါင်း {sortedTxs.length} ခု</span>
            </div>
          )}
        </div>

        {tableFeedback && (
          <div
            className={`mx-5 mt-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              tableFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {tableFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{tableFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setTableFeedback(null)}
              aria-label="ပိတ်ရန်"
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {sortedTxs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Package className="h-6 w-6" />
            </div>
            <h4 className="mt-4 text-base font-semibold text-slate-900">
              စာရင်းမှတ်တမ်း မရှိသေးပါ
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              ပထမဆုံး ဆီအဝင်စာရင်းကို စတင်ထည့်သွင်းနိုင်ပါသည် သို့မဟုတ် စမ်းသပ်အသုံးပြုကြည့်ရန် နမူနာစာရင်း
              ထည့်သွင်းနိုင်ပါသည်။
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('incoming')}
                className="min-h-[44px] rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                ပထမဆုံး ဆီအဝင်ထည့်ရန်
              </button>
              <button
                type="button"
                onClick={onLoadSampleData}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                နမူနာစာရင်း ထည့်ကြည့်ရန်
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">ရက်စွဲ</th>
                    <th className="px-5 py-3">ဆီအမျိုးအစား</th>
                    <th className="px-5 py-3 text-right">အရေအတွက်</th>
                    <th className="px-5 py-3">ပို့ဆောင်သူ / သုံးစွဲသူ</th>
                    <th className="px-5 py-3">မှတ်ချက်</th>
                    <th className="px-5 py-3 text-right">လုပ်ဆောင်ချက်</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleTxs.map((tx) => {
                    const rowColor = getTransactionRowClass(tx.type, tx.unit);
                    return (
                      <tr key={tx.id} className={`transition-colors ${rowColor}`}>
                        <td className="font-mono-num whitespace-nowrap px-5 py-3.5 font-medium">
                          {formatDisplayDate(tx.date)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-semibold">
                          {getFuelLabel(tx.fuelType)}
                        </td>
                        <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold">
                          {formatQuantityNumber(tx.quantity)}
                        </td>
                        <td className="px-5 py-3.5 font-medium">{tx.party || '-'}</td>
                        <td className="max-w-xs truncate px-5 py-3.5">{tx.note || '-'}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              aria-label="ပြင်ဆင်ရန်"
                              title="ပြင်ဆင်ရန်"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>ပြင်</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteModal(tx)}
                              aria-label="ဖျက်ရန်"
                              title="ဖျက်ရန်"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>ဖျက်</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {sortedTxs.length > ROWS_PER_PAGE && (
              <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="font-mono-num text-xs font-medium text-slate-600">
                  စုစုပေါင်း {sortedTxs.length} ခုအနက် {startRow}–{endRow} ပြသထားသည် (စာမျက်နှာ{' '}
                  {safePage}/{totalPages})
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>ရှေ့</span>
                  </button>

                  {paginationItems.map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-1.5 text-xs font-semibold text-slate-400 select-none"
                        aria-hidden="true"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCurrentPage(item)}
                        aria-current={item === safePage ? 'page' : undefined}
                        className={`font-mono-num min-h-[38px] min-w-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          item === safePage
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>နောက်</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Transaction Modal */}
      {editingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          onClick={closeEditModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-tx-title"
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 id="edit-tx-title" className="text-base font-bold text-slate-900">
                  စာရင်းမှတ်တမ်း ပြင်ဆင်ရန်
                </h3>
                <p
                  className={`mt-0.5 text-xs font-semibold ${getTransactionTextColor(
                    editingTx.type,
                    editUnit
                  )}`}
                >
                  {getTransactionTypeLabel(editingTx.type)} ·{' '}
                  {getUnitLabel(editingTx.type, editUnit)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                aria-label="ပိတ်ရန်"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 p-5">
              {editError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="edit-date"
                    className="block text-xs font-semibold leading-4 text-slate-700"
                  >
                    ရက်စွဲ
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="font-mono-num mt-1.5 flex h-[42px] w-full min-w-0 max-w-full items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm leading-5 text-slate-900 focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>

                <div className="min-w-0">
                  <span className="block text-xs font-semibold leading-4 text-slate-700">
                    ဆီအမျိုးအစား
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(['petrol', 'diesel'] as FuelType[]).map((ft) => (
                      <button
                        key={ft}
                        type="button"
                        onClick={() => setEditFuelType(ft)}
                        className={`h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                          editFuelType === ft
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

              {editingTx.type === 'incoming' && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700">ပီပါ / ပုံး</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(['barrel', 'can'] as IncomingUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setEditUnit(u)}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                          editUnit === u
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {u === 'barrel' ? 'ပီပါ' : 'ပုံး'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-qty" className="block text-xs font-semibold text-slate-700">
                    အရေအတွက် ({getUnitLabel(editingTx.type, editUnit)})
                  </label>
                  <input
                    id="edit-qty"
                    type="number"
                    min={editAllowsHalfCan ? 0.5 : 1}
                    max={editingTx.type === 'transfer' ? BARREL_TO_CAN : undefined}
                    step={editAllowsHalfCan ? 0.5 : 1}
                    inputMode={editAllowsHalfCan ? 'decimal' : 'numeric'}
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="font-mono-num mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>

                {editingTx.type !== 'transfer' && (
                  <div>
                    <label
                      htmlFor="edit-party"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {editingTx.type === 'incoming' ? 'ပို့ဆောင်သူ' : 'သုံးစွဲသူ / ဌာန'}
                    </label>
                    <input
                      id="edit-party"
                      type="text"
                      value={editParty}
                      onChange={(e) => setEditParty(e.target.value)}
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      required
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="edit-note" className="block text-xs font-semibold text-slate-700">
                  မှတ်ချက်
                </label>
                <textarea
                  id="edit-note"
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  မသိမ်းတော့ပါ
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[42px] rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingEdit ? 'သိမ်းဆည်းနေပါသည်...' : 'ပြင်ဆင်မှု သိမ်းဆည်းမည်'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          onClick={closeDeleteModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tx-title"
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-tx-title" className="text-base font-bold text-slate-900">
              စာရင်းမှတ်တမ်း ဖျက်သိမ်းရန် အတည်ပြုပါ
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              အောက်ပါ စာရင်းမှတ်တမ်းကို ဖျက်သိမ်းလိုသည်မှာ သေချာပါသလား။
            </p>

            <div className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">ရက်စွဲ</span>
                <span className="font-mono-num font-semibold">
                  {formatDisplayDate(deletingTx.date)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">အမျိုးအစား</span>
                <span
                  className={`font-semibold ${getTransactionTextColor(
                    deletingTx.type,
                    deletingTx.unit
                  )}`}
                >
                  {getTransactionTypeLabel(deletingTx.type)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ပမာဏ</span>
                <span className="font-mono-num font-bold">
                  {getFuelLabel(deletingTx.fuelType)} · {formatQuantityNumber(deletingTx.quantity)}{' '}
                  {getUnitLabel(deletingTx.type, deletingTx.unit)}
                </span>
              </div>
              {deletingTx.party && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">ပို့ဆောင်သူ / သုံးစွဲသူ</span>
                  <span className="truncate font-semibold">{deletingTx.party}</span>
                </div>
              )}
            </div>

            {deleteError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deletingBusy}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                မဖျက်တော့ပါ
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deletingBusy}
                className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingBusy ? 'ဖျက်သိမ်းနေပါသည်...' : 'အတည်ပြု ဖျက်မည်'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
