export type FuelType = 'petrol' | 'diesel';

export type TransactionType = 'incoming' | 'outgoing' | 'transfer';

export type IncomingUnit = 'barrel' | 'can';

export type OutgoingUnit = 'full_barrel' | 'open_barrel' | 'loose_can';

export type TransferUnit = 'can';

export type TransactionUnit = IncomingUnit | OutgoingUnit | TransferUnit;

export interface FuelBalance {
  fullBarrels: number;
  openBarrelRemaining: number; // 0..6 cans remaining in the opened barrel
  looseCans: number; // >= 0 loose cans
}

export interface AllBalances {
  petrol: FuelBalance;
  diesel: FuelBalance;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO timestamp for deterministic intra-day ordering
  fuelType: FuelType;
  unit: TransactionUnit;
  quantity: number;
  party: string; // ပို့ဆောင်သူ (incoming) or သုံးစွဲသူ / ဌာန (outgoing)
  reason: string; // အသုံးပြုရသည့်အကြောင်းရင်း (outgoing)
  note: string; // မှတ်ချက်
}

export interface AppSettings {
  depotName: string;
  lowStockAlertCans: {
    petrol: number;
    diesel: number;
  };
}

export interface InventoryState {
  transactions: Transaction[];
  balances: AllBalances;
  settings: AppSettings;
}

export type PageId =
  | 'dashboard'
  | 'incoming'
  | 'outgoing'
  | 'transfer'
  | 'balance'
  | 'history'
  | 'reports'
  | 'settings';
