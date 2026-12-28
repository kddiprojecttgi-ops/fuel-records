import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { FuelBalance, FuelType } from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  formatQuantityNumber,
  getFuelLabel,
  getTotalEquivalentCans,
  roundHalf,
} from '../utils/inventoryEngine.ts';

interface BalanceCardProps {
  fuelType: FuelType;
  balance: FuelBalance;
  lowStockThresholdCans: number;
  showDetailedGauge?: boolean;
}

export const BalanceCard: React.FC<BalanceCardProps> = ({
  fuelType,
  balance,
  lowStockThresholdCans,
  showDetailedGauge = false,
}) => {
  const fuelName = getFuelLabel(fuelType);
  const totalCans = getTotalEquivalentCans(balance);
  const isLowStock = lowStockThresholdCans > 0 && totalCans <= lowStockThresholdCans;
  const openBarrelUsed =
    balance.openBarrelRemaining > 0 ? roundHalf(BARREL_TO_CAN - balance.openBarrelRemaining) : 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {fuelType === 'petrol' ? 'ဓာတ်ဆီ သိုလှောင်မှု' : 'ဒီဇယ် သိုလှောင်မှု'}
          </div>
          <h3 className="mt-1 text-xl font-bold text-slate-900">{fuelName}လက်ကျန်</h3>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">စုစုပေါင်းညီမျှပမာဏ</div>
          <div className="font-mono-num mt-0.5 text-2xl font-bold text-blue-700">
            {formatQuantityNumber(totalCans)}{' '}
            <span className="text-sm font-semibold text-slate-600">ပုံး</span>
          </div>
        </div>
      </div>

      {isLowStock && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            လက်ကျန်နည်းနေပါသည် (သတ်မှတ်အနည်းဆုံး {lowStockThresholdCans} ပုံးအောက်ရောက်နေပါသည်)
          </span>
        </div>
      )}

      <div className="mt-5 grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70">
        <div className="p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">ပီပါအပြည့်</div>
          <div className="font-mono-num mt-1.5 text-2xl font-bold text-slate-900">
            {balance.fullBarrels}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">လုံး</div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">ပီပါအဖွင့်</div>
          <div className="font-mono-num mt-1.5 text-2xl font-bold text-blue-700">
            {formatQuantityNumber(balance.openBarrelRemaining)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {balance.openBarrelRemaining === 0.5
              ? 'ပုံးတစ်ဝက် ကျန်'
              : balance.openBarrelRemaining > 0
                ? 'ပုံးစာ ကျန်'
                : 'ဖွင့်ထားခြင်းမရှိ'}
          </div>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">ပုံးသီးသန့်</div>
          <div className="font-mono-num mt-1.5 text-2xl font-bold text-slate-900">
            {formatQuantityNumber(balance.looseCans)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {balance.looseCans === 0.5 ? 'ပုံး (တစ်ဝက်)' : 'ပုံး'}
          </div>
        </div>
      </div>

      {showDetailedGauge && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>လက်ရှိ ပီပါအဖွင့် အခြေအနေ (၁ ပီပါ = ၇ ပုံး)</span>
            <span className="font-mono-num font-semibold text-slate-800">
              {formatQuantityNumber(balance.openBarrelRemaining)} / {BARREL_TO_CAN} ပုံးစာ ကျန်
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-7 gap-1.5">
            {Array.from({ length: BARREL_TO_CAN }).map((_, idx) => {
              const slotFill = Math.max(0, Math.min(1, roundHalf(balance.openBarrelRemaining - idx)));
              const isHalf = slotFill === 0.5;
              const isFull = slotFill === 1;
              return (
                <div
                  key={idx}
                  className={`h-3 overflow-hidden rounded-sm transition-colors ${
                    isFull ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                  title={
                    isFull
                      ? `ကျန်ရှိပုံး ${idx + 1}`
                      : isHalf
                        ? `ပုံး ${idx + 1} (တစ်ဝက် 0.5 ပုံး ကျန်)`
                        : `ထုတ်ယူပြီး (${formatQuantityNumber(openBarrelUsed)} ပုံး)`
                  }
                >
                  {isHalf && <div className="h-full w-1/2 bg-blue-600" />}
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {balance.openBarrelRemaining > 0
              ? `အဖွင့်ပီပါထဲမှ ${formatQuantityNumber(openBarrelUsed)} ပုံး ထုတ်ယူပြီး · ${formatQuantityNumber(balance.openBarrelRemaining)} ပုံးစာ ကျန်ရှိသည်`
              : 'လက်ရှိတွင် ဖွင့်လက်စ ပီပါ မရှိပါ'}
          </div>
        </div>
      )}
    </div>
  );
};
