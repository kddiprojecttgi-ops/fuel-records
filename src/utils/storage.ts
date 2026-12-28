import type {
  AppSettings,
  InventoryState,
  Transaction,
  TransactionType,
  TransactionUnit,
} from '../types/inventory.ts';
import {
  BARREL_TO_CAN,
  createEmptyBalances,
  getTodayDateString,
  isHalfStepPositive,
  recalculateInventory,
  roundHalf,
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

export function createInitialState(): InventoryState {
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
        Number.isFinite(petrolNum) && petrolNum >= 0 && petrolNum <= 1_000_000
          ? Math.floor(petrolNum)
          : DEFAULT_SETTINGS.lowStockAlertCans.petrol,
      diesel:
        Number.isFinite(dieselNum) && dieselNum >= 0 && dieselNum <= 1_000_000
          ? Math.floor(dieselNum)
          : DEFAULT_SETTINGS.lowStockAlertCans.diesel,
    },
  };
}

export function sanitizeImportedTransactions(
  rawList: unknown[]
): { ok: true; transactions: Transaction[] } | { ok: false; error: string } {
  if (rawList.length > 5000) {
    return { ok: false, error: 'တစ်ကြိမ်လျှင် စာရင်းအများဆုံး ၅၀၀၀ ခုသာ တင်သွင်းနိုင်ပါသည်။' };
  }

  const sanitized: Transaction[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'စာရင်းမှတ်တမ်း ပုံစံ မမှန်ကန်ပါ။' };
    }
    const r = item as Record<string, unknown>;
    const type = r.type as TransactionType;
    const date = typeof r.date === 'string' ? r.date.trim() : '';
    const fuelType = r.fuelType;
    const unit = r.unit as TransactionUnit;
    const quantity = Number(r.quantity);
    const party = typeof r.party === 'string' ? r.party.trim().slice(0, 300) : '';
    const note = typeof r.note === 'string' ? r.note.trim().slice(0, 500) : '';

    if (type !== 'incoming' && type !== 'outgoing' && type !== 'transfer') {
      return { ok: false, error: 'စာရင်းအမျိုးအစား မမှန်ကန်ပါ။' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { ok: false, error: 'ရက်စွဲ ပုံစံ မမှန်ကန်ပါ။' };
    }
    if (fuelType !== 'petrol' && fuelType !== 'diesel') {
      return { ok: false, error: 'ဆီအမျိုးအစား မမှန်ကန်ပါ။' };
    }
    const allowHalfCan =
      type === 'outgoing' && (unit === 'open_barrel' || unit === 'loose_can');
    if (allowHalfCan) {
      if (!isHalfStepPositive(quantity) || quantity > 1_000_000) {
        return { ok: false, error: 'အရေအတွက် မမှန်ကန်ပါ။' };
      }
    } else if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1_000_000) {
      return { ok: false, error: 'အရေအတွက် မမှန်ကန်ပါ။' };
    }
    if (type === 'incoming' && unit !== 'barrel' && unit !== 'can') {
      return { ok: false, error: 'ဆီအဝင် ယူနစ် မမှန်ကန်ပါ။' };
    }
    if (
      type === 'outgoing' &&
      unit !== 'full_barrel' &&
      unit !== 'open_barrel' &&
      unit !== 'loose_can'
    ) {
      return { ok: false, error: 'ဆီအထွက် ယူနစ် မမှန်ကန်ပါ။' };
    }
    if (type === 'transfer' && (unit !== 'can' || quantity > BARREL_TO_CAN)) {
      return { ok: false, error: 'ပြောင်းထည့်စာရင်း အချက်အလက် မမှန်ကန်ပါ။' };
    }
    if ((type === 'incoming' || type === 'outgoing') && !party) {
      return { ok: false, error: 'ပို့ဆောင်သူ / သုံးစွဲသူ အမည် ပါဝင်ရပါမည်။' };
    }

    const id = typeof r.id === 'string' && UUID_REGEX.test(r.id) ? r.id : generateTransactionId();
    const createdAt =
      typeof r.createdAt === 'string' && !Number.isNaN(Date.parse(r.createdAt))
        ? r.createdAt
        : new Date().toISOString();

    sanitized.push({
      id,
      type,
      date,
      createdAt,
      fuelType,
      unit,
      quantity: roundHalf(quantity),
      party: type === 'transfer' ? '' : party,
      note,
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
    const transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const recalc = recalculateInventory(transactions);
    const settings = sanitizeSettingsInput(parsed.settings);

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
