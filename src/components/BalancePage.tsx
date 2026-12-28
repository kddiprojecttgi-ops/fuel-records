import React from 'react';
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle } from 'lucide-react';
import type { AllBalances, AppSettings, PageId } from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  formatQuantityNumber,
  getTotalEquivalentCans,
} from '../utils/inventoryEngine.ts';
import { BalanceCard } from './BalanceCard.tsx';

interface BalancePageProps {
  balances: AllBalances;
  settings: AppSettings;
  onNavigate: (page: PageId) => void;
}

export const BalancePage: React.FC<BalancePageProps> = ({
  balances,
  settings,
  onNavigate,
}) => {
  const petrolTotal = getTotalEquivalentCans(balances.petrol);
  const dieselTotal = getTotalEquivalentCans(balances.diesel);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">လက်ရှိ ဆီလက်ကျန်စာရင်း အသေးစိတ်</h2>
          <p className="mt-1 text-sm text-slate-500">
            ဓာတ်ဆီနှင့် ဒီဇယ် တစ်မျိုးစီအတွက် ပီပါအပြည့်၊ ပီပါအဖွင့် နှင့် ပုံးသီးသန့် လက်ကျန်များ (ပီပါ ၁ လုံး = ပုံး {BARREL_TO_CAN} ပုံး)
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('incoming')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <ArrowDownCircle className="h-4 w-4" />
            <span>ဆီအဝင်</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('outgoing')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 whitespace-nowrap"
          >
            <ArrowUpCircle className="h-4 w-4" />
            <span>ဆီအထွက်</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('transfer')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>ပီပါမှ ပုံးပြောင်းထည့်</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BalanceCard
          fuelType="petrol"
          balance={balances.petrol}
          lowStockThresholdCans={settings.lowStockAlertCans.petrol}
          showDetailedGauge
        />
        <BalanceCard
          fuelType="diesel"
          balance={balances.diesel}
          lowStockThresholdCans={settings.lowStockAlertCans.diesel}
          showDetailedGauge
        />
      </div>

      {/* Comparison Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">လက်ကျန်စာရင်း နှိုင်းယှဉ်ဇယား</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3.5">ဆီအမျိုးအစား</th>
                <th className="px-5 py-3.5 text-right">ပီပါအပြည့် (လုံး)</th>
                <th className="px-5 py-3.5 text-right">ပီပါအဖွင့် (ပုံးစာ)</th>
                <th className="px-5 py-3.5 text-right">ပုံးသီးသန့် (ပုံး)</th>
                <th className="px-5 py-3.5 text-right">စုစုပေါင်းညီမျှ (ပုံး)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="hover:bg-slate-50">
                <td className="px-5 py-4 font-bold text-slate-900">ဓာတ်ဆီ</td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-slate-800">
                  {balances.petrol.fullBarrels}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-blue-700">
                  {formatQuantityNumber(balances.petrol.openBarrelRemaining)}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-slate-800">
                  {formatQuantityNumber(balances.petrol.looseCans)}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-bold text-blue-700">
                  {formatQuantityNumber(petrolTotal)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="px-5 py-4 font-bold text-slate-900">ဒီဇယ်</td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-slate-800">
                  {balances.diesel.fullBarrels}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-blue-700">
                  {formatQuantityNumber(balances.diesel.openBarrelRemaining)}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-semibold text-slate-800">
                  {formatQuantityNumber(balances.diesel.looseCans)}
                </td>
                <td className="font-mono-num px-5 py-4 text-right font-bold text-blue-700">
                  {formatQuantityNumber(dieselTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
