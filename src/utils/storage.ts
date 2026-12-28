import type { AppSettings, InventoryState, Transaction } from '../types/inventory.ts';
import {
  MAX_BULK_TRANSACTIONS,
  MAX_QUANTITY,
  createEmptyBalances,
  getTodayDateString,
  recalculateInventory,
  validateTransactionFields,
} from './inventoryEngine.ts';

const STORAGE_KEY = 'fuel_barrel_inventory_v1';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_SETTINGS: AppSettings = {
  depotName: 'ပင်မဆီဂိုဒေါင်',
  lowStockAlertCans: {
    petrol: 7,
    diesel: 7,
  },
};

function createInitialState(): InventoryState {
  return {
    transactions: [],
    balances: createEmptyBalances(),
    settings: { ...DEFAULT_SETTINGS, lowStockAlertCans: { ...DEFAULT_SETTINGS.lowStockAlertCans } },
  };
}

export function generateTransactionId(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  }
  return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, '0').slice(-12)}`;
}

export function sanitizeSettingsInput(raw: unknown): AppSettings {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const alerts =
    obj.lowStockAlertCans && typeof obj.lowStockAlertCans === 'object'
      ? (obj.lowStockAlertCans as Record<string, unknown>)
      : {};

  const petrolNum = Number(alerts.petrol);
  const dieselNum = Number(alerts.diesel);

  return {
    depotName:
      typeof obj.depotName === 'string' && obj.depotName.trim()
        ? obj.depotName.trim().slice(0, 120)
        : DEFAULT_SETTINGS.depotName,
    lowStockAlertCans: {
      petrol:
        Number.isFinite(petrolNum) && petrolNum >= 0 && petrolNum <= MAX_QUANTITY
          ? Math.floor(petrolNum)
          : DEFAULT_SETTINGS.lowStockAlertCans.petrol,
      diesel:
        Number.isFinite(dieselNum) && dieselNum >= 0 && dieselNum <= MAX_QUANTITY
          ? Math.floor(dieselNum)
          : DEFAULT_SETTINGS.lowStockAlertCans.diesel,
    },
  };
}

export function sanitizeImportedTransactions(
  rawList: unknown[]
): { ok: true; transactions: Transaction[] } | { ok: false; error: string } {
  if (rawList.length > MAX_BULK_TRANSACTIONS) {
    return {
      ok: false,
      error: `တစ်ကြိမ်လျှင် စာရင်းအများဆုံး ${MAX_BULK_TRANSACTIONS} ခုသာ တင်သွင်းနိုင်ပါသည်။`,
    };
  }

  const sanitized: Transaction[] = [];
  for (const item of rawList) {
    const parsed = validateTransactionFields(item);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    const r = item as Record<string, unknown>;
    const id = typeof r.id === 'string' && UUID_REGEX.test(r.id) ? r.id : generateTransactionId();
    const createdAt =
      typeof r.createdAt === 'string' && !Number.isNaN(Date.parse(r.createdAt))
        ? r.createdAt
        : new Date().toISOString();

    sanitized.push({
      ...parsed.data,
      id,
      createdAt,
    });
  }

  return { ok: true, transactions: sanitized };
}

export function loadInventoryState(): InventoryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    const rawTransactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const sanitized = sanitizeImportedTransactions(rawTransactions);
    const settings = sanitizeSettingsInput(parsed.settings);
    if (!sanitized.ok) {
      return {
        transactions: [],
        balances: createEmptyBalances(),
        settings,
      };
    }
    const recalc = recalculateInventory(sanitized.transactions);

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
      note: 'ပီပါဖွင့်ပြီး ၂ ပုံး ထုတ်ပေး',
    },
  ];
}
