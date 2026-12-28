import React from 'react';
import type { FuelBalance } from '../types/inventory.ts';
import { formatQuantityNumber } from '../utils/inventoryEngine.ts';

interface BalanceSnapshotBoxProps {
  title: string;
  balance: FuelBalance;
  tone?: 'neutral' | 'emerald' | 'orange' | 'blue';
  emphasis?: boolean;
  footerNote?: string;
}

const TONE_STYLES: Record<
  NonNullable<BalanceSnapshotBoxProps['tone']>,
  {
    wrapper: string;
    title: string;
    label: string;
    value: string;
    openValue: string;
    footer: string;
  }
> = {
  neutral: {
    wrapper: 'border-slate-200 bg-slate-50',
    title: 'text-slate-500',
    label: 'text-slate-500',
    value: 'text-slate-900',
    openValue: 'text-blue-700',
    footer: 'border-slate-200 text-slate-600',
  },
  emerald: {
    wrapper: 'border-emerald-200 bg-emerald-50/70',
    title: 'text-emerald-800',
    label: 'text-emerald-700',
    value: 'text-emerald-900',
    openValue: 'text-emerald-900',
    footer: 'border-emerald-200 text-emerald-800',
  },
  orange: {
    wrapper: 'border-orange-200 bg-orange-50/70',
    title: 'text-orange-900',
    label: 'text-orange-800',
    value: 'text-orange-950',
    openValue: 'text-orange-950',
    footer: 'border-orange-200 text-orange-900',
  },
  blue: {
    wrapper: 'border-blue-200 bg-blue-50/70',
    title: 'text-blue-900',
    label: 'text-blue-700',
    value: 'text-blue-950',
    openValue: 'text-blue-700',
    footer: 'border-blue-200 text-blue-900',
  },
};

export const BalanceSnapshotBox: React.FC<BalanceSnapshotBoxProps> = ({
  title,
  balance,
  tone = 'neutral',
  emphasis = false,
  footerNote,
}) => {
  const styles = TONE_STYLES[tone];
  const numberSize = emphasis ? 'text-xl' : 'text-lg';

  return (
    <div className={`rounded-lg border p-4 ${styles.wrapper}`}>
      <div className={`text-xs font-semibold ${styles.title}`}>{title}</div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className={`text-xs ${styles.label}`}>ပီပါအပြည့်</div>
          <div className={`font-mono-num mt-1 font-bold ${numberSize} ${styles.value}`}>
            {balance.fullBarrels}
          </div>
        </div>
        <div>
          <div className={`text-xs ${styles.label}`}>ပီပါအဖွင့်</div>
          <div className={`font-mono-num mt-1 font-bold ${numberSize} ${styles.openValue}`}>
            {formatQuantityNumber(balance.openBarrelRemaining)}
          </div>
        </div>
        <div>
          <div className={`text-xs ${styles.label}`}>ပုံးသီးသန့်</div>
          <div className={`font-mono-num mt-1 font-bold ${numberSize} ${styles.value}`}>
            {formatQuantityNumber(balance.looseCans)}
          </div>
        </div>
      </div>
      {footerNote && (
        <div className={`mt-3 border-t pt-2.5 text-xs font-medium ${styles.footer}`}>
          {footerNote}
        </div>
      )}
    </div>
  );
};
