import type {
  AllBalances,
  FuelBalance,
  FuelType,
  Transaction,
  TransactionType,
  TransactionUnit,
} from '../types/inventory.ts';

export const BARREL_TO_CAN = 7;
export const MAX_QUANTITY = 1_000_000;
export const MAX_BULK_TRANSACTIONS = 5000;

const EMPTY_FUEL_BALANCE: FuelBalance = {
  fullBarrels: 0,
  openBarrelRemaining: 0,
  looseCans: 0,
};

export function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

export function isHalfStepPositive(value: number): boolean {
  return (
    Number.isFinite(value) &&
    value > 0 &&
    Math.abs(value * 2 - Math.round(value * 2)) < 1e-9
  );
}

export function formatQuantityNumber(value: number): string {
  const clean = roundHalf(value);
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function validateTransactionFields(
  body: unknown
): { ok: true; data: Omit<Transaction, 'id' | 'createdAt'> } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'အချက်အလက် ပုံစံ မမှန်ကန်ပါ။' };
  }
  const b = body as Record<string, unknown>;
  const type = b.type;
  const date = typeof b.date === 'string' ? b.date.trim() : '';
  const fuelType = b.fuelType;
  const unit = b.unit;
  const quantity =
    typeof b.quantity === 'number' || typeof b.quantity === 'string' ? Number(b.quantity) : NaN;
  const party = typeof b.party === 'string' ? b.party.trim().slice(0, 300) : '';
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 500) : '';

  if (type !== 'incoming' && type !== 'outgoing' && type !== 'transfer') {
    return { ok: false, error: 'လုပ်ဆောင်ချက် အမျိုးအစား မမှန်ကန်ပါ။' };
  }
  if (!isValidDateString(date)) {
    return { ok: false, error: 'ရက်စွဲ ပုံစံ မမှန်ကန်ပါ။' };
  }
  if (fuelType !== 'petrol' && fuelType !== 'diesel') {
    return { ok: false, error: 'ဆီအမျိုးအစား မမှန်ကန်ပါ။' };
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
  if (type === 'transfer' && unit !== 'can') {
    return { ok: false, error: 'ပြောင်းထည့်ယူနစ် မမှန်ကန်ပါ။' };
  }

  const allowsHalfCan =
    type === 'outgoing' && (unit === 'open_barrel' || unit === 'loose_can');
  if (allowsHalfCan) {
    if (!isHalfStepPositive(quantity) || quantity > MAX_QUANTITY) {
      return {
        ok: false,
        error: 'အရေအတွက်သည် 0.5 (ပုံးတစ်ဝက်) သို့မဟုတ် 0.5 စီတိုးသော မှန်ကန်သည့် ပမာဏ ဖြစ်ရပါမည်။',
      };
    }
  } else if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
    return { ok: false, error: 'အရေအတွက်သည် ၁ နှင့်အထက် မှန်ကန်သော ကိန်းပြည့်ဖြစ်ရပါမည်။' };
  }

  if (type === 'transfer' && quantity > BARREL_TO_CAN) {
    return { ok: false, error: 'တစ်ကြိမ်လျှင် ၁ မှ ၇ ပုံးအတွင်းသာ ပြောင်းထည့်နိုင်ပါသည်။' };
  }
  if (type === 'incoming' && !party) {
    return { ok: false, error: 'ပို့ဆောင်သူအမည် ထည့်သွင်းပေးပါ။' };
  }
  if (type === 'outgoing' && !party) {
    return { ok: false, error: 'သုံးစွဲသူ / ဌာန အမည် ထည့်သွင်းပေးပါ။' };
  }

  return {
    ok: true,
    data: {
      type,
      date,
      fuelType,
      unit: unit as TransactionUnit,
      quantity: roundHalf(quantity),
      party: type === 'transfer' ? '' : party,
      note,
    },
  };
}

export function createEmptyBalances(): AllBalances {
  return {
    petrol: { ...EMPTY_FUEL_BALANCE },
    diesel: { ...EMPTY_FUEL_BALANCE },
  };
}

function cloneBalance(b: FuelBalance): FuelBalance {
  return {
    fullBarrels: b.fullBarrels,
    openBarrelRemaining: roundHalf(b.openBarrelRemaining),
    looseCans: roundHalf(b.looseCans),
  };
}

export function getFuelLabel(fuelType: FuelType): string {
  return fuelType === 'petrol' ? 'ဓာတ်ဆီ' : 'ဒီဇယ်';
}

export function getTransactionTypeLabel(type: TransactionType): string {
  switch (type) {
    case 'incoming':
      return 'ဆီအဝင်';
    case 'outgoing':
      return 'ဆီအထွက်';
    case 'transfer':
      return 'ပီပါမှ ပုံးပြောင်းထည့်';
  }
}

export function getUnitLabel(type: TransactionType, unit: TransactionUnit): string {
  if (type === 'incoming') {
    return unit === 'barrel' ? 'ပီပါ' : 'ပုံး';
  }
  if (type === 'outgoing') {
    if (unit === 'full_barrel') return 'ပီပါအပြည့်';
    if (unit === 'open_barrel') return 'ပုံးအဖွင့် (ပီပါမှ)';
    return 'ပုံးသီးသန့်';
  }
  return 'ပုံး';
}

export function getTotalEquivalentCans(balance: FuelBalance): number {
  return roundHalf(
    balance.fullBarrels * BARREL_TO_CAN +
      balance.openBarrelRemaining +
      balance.looseCans
  );
}

export function getTotalBarrelCans(balance: FuelBalance): number {
  return roundHalf(balance.fullBarrels * BARREL_TO_CAN + balance.openBarrelRemaining);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthString(): string {
  return getTodayDateString().slice(0, 7);
}

export function getCurrentYearString(): string {
  return getTodayDateString().slice(0, 4);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export interface StepResult {
  ok: boolean;
  balance: FuelBalance;
  error?: string;
}

export function applyTransactionToBalance(
  current: FuelBalance,
  tx: Pick<Transaction, 'type' | 'fuelType' | 'unit' | 'quantity' | 'date'>
): StepResult {
  const next = cloneBalance(current);
  const fuelName = getFuelLabel(tx.fuelType);
  const qty = roundHalf(tx.quantity);

  const allowHalfCan =
    tx.type === 'outgoing' && (tx.unit === 'open_barrel' || tx.unit === 'loose_can');

  if (allowHalfCan) {
    if (!isHalfStepPositive(tx.quantity)) {
      return {
        ok: false,
        balance: current,
        error: 'အရေအတွက်သည် 0.5 (ပုံးတစ်ဝက်) သို့မဟုတ် 0.5 စီတိုးသော ပမာဏ ဖြစ်ရပါမည်။',
      };
    }
  } else if (!Number.isInteger(tx.quantity) || tx.quantity <= 0) {
    return {
      ok: false,
      balance: current,
      error: 'အရေအတွက်သည် သုညထက်ကြီးသော ကိန်းပြည့်ဖြစ်ရပါမည်။',
    };
  }

  if (tx.type === 'incoming') {
    if (tx.unit === 'barrel') {
      next.fullBarrels += qty;
    } else if (tx.unit === 'can') {
      next.looseCans = roundHalf(next.looseCans + qty);
    } else {
      return {
        ok: false,
        balance: current,
        error: 'ဆီအဝင် ယူနစ် မမှန်ကန်ပါ။',
      };
    }
    return { ok: true, balance: next };
  }

  if (tx.type === 'transfer') {
    if (qty < 1 || qty > BARREL_TO_CAN) {
      return {
        ok: false,
        balance: current,
        error: 'ပီပါမှ ပုံးသို့ တစ်ကြိမ်လျှင် ၁ ပုံးမှ ၇ ပုံးအတွင်းသာ ပြောင်းထည့်နိုင်ပါသည်။',
      };
    }
    const availableInBarrels = getTotalBarrelCans(next);
    if (availableInBarrels < qty) {
      return {
        ok: false,
        balance: current,
        error: `${fuelName} ပီပါလက်ကျန် မလုံလောက်ပါ (ပီပါထဲတွင် ${formatQuantityNumber(availableInBarrels)} ပုံးစာသာ ကျန်ရှိပါသည်)။`,
      };
    }

    if (next.openBarrelRemaining >= qty) {
      next.openBarrelRemaining = roundHalf(next.openBarrelRemaining - qty);
    } else {
      const remainingNeed = roundHalf(qty - next.openBarrelRemaining);
      const barrelsToOpen = Math.ceil(remainingNeed / BARREL_TO_CAN);
      next.fullBarrels -= barrelsToOpen;
      next.openBarrelRemaining = roundHalf(barrelsToOpen * BARREL_TO_CAN - remainingNeed);
    }
    next.looseCans = roundHalf(next.looseCans + qty);
    return { ok: true, balance: next };
  }

  // Outgoing transaction
  if (tx.unit === 'full_barrel') {
    if (next.fullBarrels < qty) {
      return {
        ok: false,
        balance: current,
        error: `${fuelName} ပီပါအပြည့် လက်ကျန် မလုံလောက်ပါ (လက်ကျန် ${next.fullBarrels} လုံးသာ ရှိပါသည်)။`,
      };
    }
    next.fullBarrels -= qty;
    return { ok: true, balance: next };
  }

  if (tx.unit === 'open_barrel') {
    const availableInBarrels = getTotalBarrelCans(next);
    if (availableInBarrels < qty) {
      return {
        ok: false,
        balance: current,
        error: `${fuelName} ပီပါထဲတွင် လက်ကျန် မလုံလောက်ပါ (စုစုပေါင်း ${formatQuantityNumber(availableInBarrels)} ပုံးစာသာ ရှိပါသည်)။`,
      };
    }
    if (next.openBarrelRemaining >= qty) {
      next.openBarrelRemaining = roundHalf(next.openBarrelRemaining - qty);
    } else {
      const remainingNeed = roundHalf(qty - next.openBarrelRemaining);
      const barrelsToOpen = Math.ceil(remainingNeed / BARREL_TO_CAN);
      next.fullBarrels -= barrelsToOpen;
      next.openBarrelRemaining = roundHalf(barrelsToOpen * BARREL_TO_CAN - remainingNeed);
    }
    return { ok: true, balance: next };
  }

  if (tx.unit === 'loose_can') {
    if (next.looseCans < qty) {
      return {
        ok: false,
        balance: current,
        error: `${fuelName} ပုံးသီးသန့် လက်ကျန် မလုံလောက်ပါ (လက်ကျန် ${formatQuantityNumber(next.looseCans)} ပုံးသာ ရှိပါသည်)။`,
      };
    }
    next.looseCans = roundHalf(next.looseCans - qty);
    return { ok: true, balance: next };
  }

  return {
    ok: false,
    balance: current,
    error: 'ဆီအထွက် ယူနစ် မမှန်ကန်ပါ။',
  };
}

function sortTransactionsChronologically(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    const dateDiff = a.date.localeCompare(b.date);
    if (dateDiff !== 0) return dateDiff;
    const createdDiff = a.createdAt.localeCompare(b.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}

export function sortTransactionsNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date);
    if (dateDiff !== 0) return dateDiff;
    const createdDiff = b.createdAt.localeCompare(a.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return b.id.localeCompare(a.id);
  });
}

export function getRecentTransactions(
  transactions: Transaction[],
  limit: number,
  typeFilter?: TransactionType
): Transaction[] {
  const filtered = typeFilter ? transactions.filter((t) => t.type === typeFilter) : transactions;
  return sortTransactionsNewestFirst(filtered).slice(0, limit);
}

export interface RecalculateResult {
  ok: boolean;
  balances: AllBalances;
  sortedTransactions: Transaction[];
  error?: string;
}

export function recalculateInventory(transactions: Transaction[]): RecalculateResult {
  const sorted = sortTransactionsChronologically(transactions);
  const balances = createEmptyBalances();

  for (const tx of sorted) {
    const res = applyTransactionToBalance(balances[tx.fuelType], tx);
    if (!res.ok) {
      return {
        ok: false,
        balances: createEmptyBalances(),
        sortedTransactions: sorted,
        error: `${formatDisplayDate(tx.date)} ရက်စွဲပါ စာရင်းကြောင့် လက်ကျန်အနှုတ်ဖြစ်သွားနိုင်ပါသည် — ${res.error}`,
      };
    }
    balances[tx.fuelType] = res.balance;
  }

  return {
    ok: true,
    balances,
    sortedTransactions: sorted,
  };
}

export function previewTransfer(
  balance: FuelBalance,
  fuelType: FuelType,
  cans: number
): StepResult {
  return applyTransactionToBalance(balance, {
    type: 'transfer',
    fuelType,
    unit: 'can',
    quantity: cans,
    date: getTodayDateString(),
  });
}

export interface PeriodFlowSummary {
  petrol: {
    inBarrels: number;
    inCans: number;
    inTotalCans: number;
    outBarrels: number;
    outCans: number;
    outTotalCans: number;
    transferCans: number;
  };
  diesel: {
    inBarrels: number;
    inCans: number;
    inTotalCans: number;
    outBarrels: number;
    outCans: number;
    outTotalCans: number;
    transferCans: number;
  };
}

export function summarizeTransactions(transactions: Transaction[]): PeriodFlowSummary {
  const summary: PeriodFlowSummary = {
    petrol: {
      inBarrels: 0,
      inCans: 0,
      inTotalCans: 0,
      outBarrels: 0,
      outCans: 0,
      outTotalCans: 0,
      transferCans: 0,
    },
    diesel: {
      inBarrels: 0,
      inCans: 0,
      inTotalCans: 0,
      outBarrels: 0,
      outCans: 0,
      outTotalCans: 0,
      transferCans: 0,
    },
  };

  for (const tx of transactions) {
    const bucket = summary[tx.fuelType];
    if (tx.type === 'incoming') {
      if (tx.unit === 'barrel') {
        bucket.inBarrels += tx.quantity;
        bucket.inTotalCans = roundHalf(bucket.inTotalCans + tx.quantity * BARREL_TO_CAN);
      } else {
        bucket.inCans = roundHalf(bucket.inCans + tx.quantity);
        bucket.inTotalCans = roundHalf(bucket.inTotalCans + tx.quantity);
      }
    } else if (tx.type === 'outgoing') {
      if (tx.unit === 'full_barrel') {
        bucket.outBarrels += tx.quantity;
        bucket.outTotalCans = roundHalf(bucket.outTotalCans + tx.quantity * BARREL_TO_CAN);
      } else {
        bucket.outCans = roundHalf(bucket.outCans + tx.quantity);
        bucket.outTotalCans = roundHalf(bucket.outTotalCans + tx.quantity);
      }
    } else if (tx.type === 'transfer') {
      bucket.transferCans = roundHalf(bucket.transferCans + tx.quantity);
    }
  }

  return summary;
}

export function formatBarrelAndCanText(barrels: number, cans: number): string {
  const parts: string[] = [];
  if (barrels > 0) parts.push(`${barrels} ပီပါ`);
  if (cans > 0) parts.push(`${formatQuantityNumber(cans)} ပုံး`);
  if (parts.length === 0) return '0 ပုံး';
  return parts.join(' ၊ ');
}
