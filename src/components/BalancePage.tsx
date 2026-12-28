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
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BalanceCard
          fuelType="diesel"
          balance={balances.diesel}
          lowStockThresholdCans={settings.lowStockAlertCans.diesel}
          showDetailedGauge
        />
        <BalanceCard
          fuelType="petrol"
          balance={balances.petrol}
          lowStockThresholdCans={settings.lowStockAlertCans.petrol}
          showDetailedGauge
        />
      </div>
    </div>
  );
};
