import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { AllBalances, AppSettings, Transaction } from '../types/inventory.ts';
import {
  formatBarrelAndCanText,
  formatDisplayDate,
  formatQuantityNumber,
  getCurrentMonthString,
  getCurrentYearString,
  getFuelLabel,
  getTodayDateString,
  getTotalEquivalentCans,
  getTransactionTypeLabel,
  getUnitLabel,
  sortTransactionsNewestFirst,
  summarizeTransactions,
} from '../utils/inventoryEngine.ts';
import { downloadTransactionsCsv } from '../utils/csvExport.ts';

interface ReportsPageProps {
  balances: AllBalances;
  transactions: Transaction[];
  settings: AppSettings;
}

type ReportPeriod = 'daily' | 'monthly' | 'yearly';

export const ReportsPage: React.FC<ReportsPageProps> = ({
  balances,
  transactions,
  settings,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('daily');
  const [selectedDay, setSelectedDay] = useState(getTodayDateString());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthString());
  const [selectedYear, setSelectedYear] = useState(getCurrentYearString());

  const availableYears = useMemo(() => {
    const years = new Set<string>([getCurrentYearString()]);
    for (const tx of transactions) {
      if (tx.date && tx.date.length >= 4) {
        years.add(tx.date.slice(0, 4));
      }
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const periodTransactions = useMemo(() => {
    const list = transactions.filter((tx) => {
      if (period === 'daily') return tx.date === selectedDay;
      if (period === 'monthly') return tx.date.startsWith(selectedMonth);
      return tx.date.startsWith(selectedYear);
    });
    return sortTransactionsNewestFirst(list);
  }, [transactions, period, selectedDay, selectedMonth, selectedYear]);

  const summary = useMemo(() => summarizeTransactions(periodTransactions), [periodTransactions]);

  const periodLabel = useMemo(() => {
    if (period === 'daily') return `နေ့စဉ်အစီရင်ခံစာ (${formatDisplayDate(selectedDay)})`;
    if (period === 'monthly') {
      const [y, m] = selectedMonth.split('-');
      return `လစဉ်အစီရင်ခံစာ (${m}/${y})`;
    }
    return `နှစ်စဉ်အစီရင်ခံစာ (${selectedYear} ခုနှစ်)`;
  }, [period, selectedDay, selectedMonth, selectedYear]);

  const handleExportCsv = () => {
    const suffix =
      period === 'daily' ? selectedDay : period === 'monthly' ? selectedMonth : selectedYear;
    downloadTransactionsCsv(
      `fuel-report-${period}-${suffix}.csv`,
      periodTransactions,
      balances,
      `${settings.depotName} - ${periodLabel}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Controls (Hidden on print) */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'daily', label: 'နေ့စဉ်' },
                  { id: 'monthly', label: 'လစဉ်' },
                  { id: 'yearly', label: 'နှစ်စဉ်' },
                ] as { id: ReportPeriod; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`min-h-[40px] rounded-md px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    period === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {period === 'daily' && (
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                aria-label="နေ့ရက်ရွေးချယ်ရန်"
                className="font-mono-num min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            )}
            {period === 'monthly' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="လရွေးချယ်ရန်"
                className="font-mono-num min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            )}
            {period === 'yearly' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="နှစ်ရွေးချယ်ရန်"
                className="font-mono-num min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y} ခုနှစ်
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Print ထုတ်ရန်</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Excel / CSV ဒေါင်းလုဒ်</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Report Body */}
      <div className="print-container space-y-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-200 pb-4">
          <div className="text-xs font-semibold text-blue-700">{settings.depotName}</div>
          <h2 className="mt-1 text-xl font-bold text-slate-900">{periodLabel}</h2>
          <p className="mt-1 text-xs text-slate-500">
            ပီပါ ၁ လုံး = ပုံး ၇ ပုံး · ဓာတ်ဆီနှင့် ဒီဇယ် သီးခြားစာရင်း
          </p>
        </div>

        {/* Period Flow Summary */}
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            ကာလအတွင်း ဆီအဝင် / ဆီအထွက် နှင့် ပြောင်းထည့်မှု အကျဉ်းချုပ်
          </h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">ဆီအမျိုးအစား</th>
                  <th className="px-4 py-3 text-emerald-700">ဆီအဝင် စုစုပေါင်း</th>
                  <th className="px-4 py-3 text-red-700">ဆီအထွက် စုစုပေါင်း</th>
                  <th className="px-4 py-3 text-blue-700">ပီပါမှ ပုံးပြောင်းထည့်မှု</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3.5 font-bold text-slate-900">ဓာတ်ဆီ</td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-emerald-700">
                    {formatBarrelAndCanText(summary.petrol.inBarrels, summary.petrol.inCans)} (ညီမျှ{' '}
                    {formatQuantityNumber(summary.petrol.inTotalCans)} ပုံး)
                  </td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-red-700">
                    {formatBarrelAndCanText(summary.petrol.outBarrels, summary.petrol.outCans)}{' '}
                    (ညီမျှ {formatQuantityNumber(summary.petrol.outTotalCans)} ပုံး)
                  </td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-blue-700">
                    {formatQuantityNumber(summary.petrol.transferCans)} ပုံး
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-bold text-slate-900">ဒီဇယ်</td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-emerald-700">
                    {formatBarrelAndCanText(summary.diesel.inBarrels, summary.diesel.inCans)} (ညီမျှ{' '}
                    {formatQuantityNumber(summary.diesel.inTotalCans)} ပုံး)
                  </td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-red-700">
                    {formatBarrelAndCanText(summary.diesel.outBarrels, summary.diesel.outCans)}{' '}
                    (ညီမျှ {formatQuantityNumber(summary.diesel.outTotalCans)} ပုံး)
                  </td>
                  <td className="font-mono-num px-4 py-3.5 font-semibold text-blue-700">
                    {formatQuantityNumber(summary.diesel.transferCans)} ပုံး
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Current Inventory Snapshot */}
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            လက်ရှိ လက်ကျန်စာရင်း (ပီပါအပြည့် · ပီပါအဖွင့် · ပုံးသီးသန့်)
          </h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">ဆီအမျိုးအစား</th>
                  <th className="px-4 py-3 text-right">ပီပါအပြည့် (လုံး)</th>
                  <th className="px-4 py-3 text-right">ပီပါအဖွင့် (ပုံးစာ)</th>
                  <th className="px-4 py-3 text-right">ပုံးသီးသန့် (ပုံး)</th>
                  <th className="px-4 py-3 text-right">စုစုပေါင်းညီမျှ (ပုံး)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3.5 font-bold text-slate-900">ဓာတ်ဆီ</td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                    {balances.petrol.fullBarrels}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-blue-700">
                    {formatQuantityNumber(balances.petrol.openBarrelRemaining)}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                    {formatQuantityNumber(balances.petrol.looseCans)}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-bold text-blue-700">
                    {formatQuantityNumber(getTotalEquivalentCans(balances.petrol))}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-bold text-slate-900">ဒီဇယ်</td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                    {balances.diesel.fullBarrels}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-blue-700">
                    {formatQuantityNumber(balances.diesel.openBarrelRemaining)}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                    {formatQuantityNumber(balances.diesel.looseCans)}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-right font-bold text-blue-700">
                    {formatQuantityNumber(getTotalEquivalentCans(balances.diesel))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Period Transactions */}
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            ကာလအတွင်း စာရင်းမှတ်တမ်းအသေးစိတ် ({periodTransactions.length} ကြိမ်)
          </h3>
          {periodTransactions.length === 0 ? (
            <div className="mt-3 rounded-lg border border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
              ရွေးချယ်ထားသော ကာလအတွင်း စာရင်းမှတ်တမ်း မရှိပါ။
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">ရက်စွဲ</th>
                    <th className="px-4 py-3">လုပ်ဆောင်ချက်</th>
                    <th className="px-4 py-3">ဆီအမျိုးအစား</th>
                    <th className="px-4 py-3">ယူနစ်</th>
                    <th className="px-4 py-3 text-right">အရေအတွက်</th>
                    <th className="px-4 py-3">ပို့ဆောင်သူ / သုံးစွဲသူ</th>
                    <th className="px-4 py-3">မှတ်ချက်</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periodTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="font-mono-num whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 font-semibold ${
                          tx.type === 'incoming'
                            ? 'text-emerald-700'
                            : tx.type === 'outgoing'
                              ? 'text-red-700'
                              : 'text-blue-700'
                        }`}
                      >
                        {getTransactionTypeLabel(tx.type)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                        {getFuelLabel(tx.fuelType)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {getUnitLabel(tx.type, tx.unit)}
                      </td>
                      <td className="font-mono-num whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                        {formatQuantityNumber(tx.quantity)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{tx.party || '-'}</td>
                      <td className="px-4 py-3 text-slate-500">{tx.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
