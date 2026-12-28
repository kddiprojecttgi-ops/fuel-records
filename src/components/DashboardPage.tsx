import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  ChevronLeft,
  ChevronRight,
  Package,
} from 'lucide-react';
import type { AllBalances, AppSettings, PageId, Transaction } from '../types/inventory.ts';
import {
  formatDisplayDate,
  formatQuantityNumber,
  getFuelLabel,
  getTransactionTypeLabel,
  getUnitLabel,
  roundHalf,
  sortTransactionsNewestFirst,
} from '../utils/inventoryEngine.ts';
import { BalanceCard } from './BalanceCard.tsx';

interface DashboardPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  settings: AppSettings;
  onNavigate: (page: PageId) => void;
  onLoadSampleData: () => void;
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

export const DashboardPage: React.FC<DashboardPageProps> = ({
  balances,
  transactions,
  settings,
  onNavigate,
  onLoadSampleData,
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  const totalFullBarrels = balances.petrol.fullBarrels + balances.diesel.fullBarrels;
  const totalOpenBarrelCans = roundHalf(
    balances.petrol.openBarrelRemaining + balances.diesel.openBarrelRemaining
  );
  const totalLooseCans = roundHalf(balances.petrol.looseCans + balances.diesel.looseCans);

  const sortedTxs = useMemo(() => sortTransactionsNewestFirst(transactions), [transactions]);
  const totalPages = Math.max(1, Math.ceil(sortedTxs.length / ROWS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (safePage - 1) * ROWS_PER_PAGE;
  const visibleTxs = sortedTxs.slice(startIndex, startIndex + ROWS_PER_PAGE);
  const startRow = sortedTxs.length === 0 ? 0 : startIndex + 1;
  const endRow = Math.min(startIndex + ROWS_PER_PAGE, sortedTxs.length);
  const paginationItems = useMemo(
    () => getPaginationItems(safePage, totalPages),
    [safePage, totalPages]
  );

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
            <div className="font-mono-num text-xs font-semibold text-slate-600">
              စုစုပေါင်း {sortedTxs.length} ခု
            </div>
          )}
        </div>

        {sortedTxs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Package className="h-6 w-6" />
            </div>
            <h4 className="mt-4 text-base font-semibold text-slate-900">
              စာရင်းမှတ်တမ်း မရှိသေးပါ
            </h4>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              ပထမဆုံး ဆီအဝင်စာရင်းကို စတင်ထည့်သွင်းနိုင်ပါသည် သို့မဟုတ် စမ်းသပ်အသုံးပြုကြည့်ရန် နမူနာစာရင်း ထည့်သွင်းနိုင်ပါသည်။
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
                    <th className="px-5 py-3">အမျိုးအစား</th>
                    <th className="px-5 py-3">ဆီအမျိုးအစား</th>
                    <th className="px-5 py-3">ယူနစ်</th>
                    <th className="px-5 py-3 text-right">အရေအတွက်</th>
                    <th className="px-5 py-3">ပို့ဆောင်သူ / သုံးစွဲသူ</th>
                    <th className="px-5 py-3">မှတ်ချက်</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleTxs.map((tx) => {
                    const typeColor =
                      tx.type === 'incoming'
                        ? 'text-emerald-700'
                        : tx.type === 'outgoing'
                          ? 'text-red-700'
                          : 'text-blue-700';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/80">
                        <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-slate-700">
                          {formatDisplayDate(tx.date)}
                        </td>
                        <td className={`whitespace-nowrap px-5 py-3.5 font-semibold ${typeColor}`}>
                          {getTransactionTypeLabel(tx.type)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-900">
                          {getFuelLabel(tx.fuelType)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                          {getUnitLabel(tx.type, tx.unit)}
                        </td>
                        <td className="font-mono-num whitespace-nowrap px-5 py-3.5 text-right font-bold text-slate-900">
                          {formatQuantityNumber(tx.quantity)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{tx.party || '-'}</td>
                        <td className="max-w-xs truncate px-5 py-3.5 text-slate-500">
                          {tx.note || '-'}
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
    </div>
  );
};
