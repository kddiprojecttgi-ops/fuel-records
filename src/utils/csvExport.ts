import type { AllBalances, Transaction } from '../types/inventory.ts';
import {
  formatDisplayDate,
  getFuelLabel,
  getTotalEquivalentCans,
  getTransactionTypeLabel,
  getUnitLabel,
} from './inventoryEngine.ts';

const FORMULA_TRIGGER_RE = /^[\s\u00A0]*[=+\-@\t\r]/;

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula/DDE injection on text fields
  const safe = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadTransactionsCsv(
  filename: string,
  transactions: Transaction[],
  balances?: AllBalances,
  reportTitle?: string
): void {
  const rows: string[] = [];

  if (reportTitle) {
    rows.push(escapeCsvCell(reportTitle));
    rows.push('');
  }

  if (balances) {
    rows.push(
      ['ဆီအမျိုးအစား', 'ပီပါအပြည့် (လုံး)', 'ပီပါအဖွင့် (ပုံးစာ)', 'ပုံးသီးသန့် (ပုံး)', 'စုစုပေါင်းညီမျှ (ပုံး)']
        .map(escapeCsvCell)
        .join(',')
    );
    rows.push(
      [
        'ဓာတ်ဆီ',
        balances.petrol.fullBarrels,
        balances.petrol.openBarrelRemaining,
        balances.petrol.looseCans,
        getTotalEquivalentCans(balances.petrol),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    rows.push(
      [
        'ဒီဇယ်',
        balances.diesel.fullBarrels,
        balances.diesel.openBarrelRemaining,
        balances.diesel.looseCans,
        getTotalEquivalentCans(balances.diesel),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    rows.push('');
  }

  const headers = [
    'ရက်စွဲ',
    'လုပ်ဆောင်ချက်',
    'ဆီအမျိုးအစား',
    'အမျိုးအစား / ယူနစ်',
    'အရေအတွက်',
    'ပို့ဆောင်သူ / သုံးစွဲသူ',
    'မှတ်ချက်',
  ];
  rows.push(headers.map(escapeCsvCell).join(','));

  for (const tx of transactions) {
    rows.push(
      [
        formatDisplayDate(tx.date),
        getTransactionTypeLabel(tx.type),
        getFuelLabel(tx.fuelType),
        getUnitLabel(tx.type, tx.unit),
        tx.quantity,
        tx.party || '-',
        tx.note || '-',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  // UTF-8 BOM for clean Myanmar Unicode rendering in Excel
  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
