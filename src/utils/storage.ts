import type { AppSettings, InventoryState, Transaction } from '../types/inventory.ts';
import {
  createEmptyBalances,
  getTodayDateString,
  recalculateInventory,
} from './inventoryEngine.ts';

const STORAGE_KEY = 'fuel_barrel_inventory_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  depotName: 'ပင်မဆီဂိုဒေါင်',
  lowStockAlertCans: {
    petrol: 7,
    diesel: 7,
  },
};

export function createInitialState(): InventoryState {
  return {
    transactions: [],
    balances: createEmptyBalances(),
    settings: { ...DEFAULT_SETTINGS, lowStockAlertCans: { ...DEFAULT_SETTINGS.lowStockAlertCans } },
  };
}

export function generateTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadInventoryState(): InventoryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    const transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const recalc = recalculateInventory(transactions);
    const settings: AppSettings = {
      depotName:
        typeof parsed.settings?.depotName === 'string' && parsed.settings.depotName.trim()
          ? parsed.settings.depotName.trim()
          : DEFAULT_SETTINGS.depotName,
      lowStockAlertCans: {
        petrol:
          typeof parsed.settings?.lowStockAlertCans?.petrol === 'number' &&
          parsed.settings.lowStockAlertCans.petrol >= 0
            ? parsed.settings.lowStockAlertCans.petrol
            : DEFAULT_SETTINGS.lowStockAlertCans.petrol,
        diesel:
          typeof parsed.settings?.lowStockAlertCans?.diesel === 'number' &&
          parsed.settings.lowStockAlertCans.diesel >= 0
            ? parsed.settings.lowStockAlertCans.diesel
            : DEFAULT_SETTINGS.lowStockAlertCans.diesel,
      },
    };

    if (!recalc.ok) {
      return {
        transactions: [],
        balances: createEmptyBalances(),
        settings,
      };
    }

    return {
      transactions: recalc.sortedTransactions,
      balances: recalc.balances,
      settings,
    };
  } catch {
    return createInitialState();
  }
}

export function saveInventoryState(state: InventoryState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function createSampleTransactions(): Transaction[] {
  const today = getTodayDateString();
  const baseTime = Date.now() - 1000 * 60 * 60 * 24;
  const iso = (offsetMs: number) => new Date(baseTime + offsetMs).toISOString();

  return [
    {
      id: generateTransactionId(),
      type: 'incoming',
      date: today,
      createdAt: iso(1000),
      fuelType: 'petrol',
      unit: 'barrel',
      quantity: 3,
      party: 'ရန်ကုန်ပင်မဆီဖြန့်ဖြူးရေး',
      reason: '',
      note: 'ကနဦး ဓာတ်ဆီပီပါအဝင်',
    },
    {
      id: generateTransactionId(),
      type: 'incoming',
      date: today,
      createdAt: iso(2000),
      fuelType: 'diesel',
      unit: 'barrel',
      quantity: 4,
      party: 'မန္တလေးဆီသိုလှောင်ရုံ',
      reason: '',
      note: 'ဒီဇယ်ပီပါ ၄ လုံး ရောက်ရှိ',
    },
    {
      id: generateTransactionId(),
      type: 'transfer',
      date: today,
      createdAt: iso(3000),
      fuelType: 'petrol',
      unit: 'can',
      quantity: 3,
      party: '',
      reason: '',
      note: 'ပီပါမှ ပုံးသီးသန့်သို့ ၃ ပုံး ခွဲထည့်',
    },
    {
      id: generateTransactionId(),
      type: 'outgoing',
      date: today,
      createdAt: iso(4000),
      fuelType: 'petrol',
      unit: 'loose_can',
      quantity: 1,
      party: 'ယာဉ်မောင်းဌာန',
      reason: 'ကုန်တင်ယာဉ် ခရီးစဉ်သုံး',
      note: 'ပုံးသီးသန့်မှ ထုတ်ယူ',
    },
    {
      id: generateTransactionId(),
      type: 'outgoing',
      date: today,
      createdAt: iso(5000),
      fuelType: 'diesel',
      unit: 'open_barrel',
      quantity: 2,
      party: 'မီးစက်ဌာန',
      reason: 'မီးစက်မောင်းနှင်ရန်',
      note: 'ပီပါဖွင့်ပြီး ၂ ပုံး ထုတ်ပေး',
    },
  ];
}
