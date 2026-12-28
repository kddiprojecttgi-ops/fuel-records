import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AppSettings,
  FuelType,
  InventoryState,
  Transaction,
  TransactionType,
  TransactionUnit,
} from './src/types/inventory.ts';
import {
  BARREL_TO_CAN,
  createEmptyBalances,
  recalculateInventory,
} from './src/utils/inventoryEngine.ts';
import { DEFAULT_SETTINGS } from './src/utils/storage.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    return null;
  }
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let writeQueue: Promise<void> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function isSchemaMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code || '';
  const msg = err.message || '';
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the function') ||
    msg.includes('does not exist')
  );
}

interface DbTransactionRow {
  id: string;
  type: TransactionType;
  tx_date: string;
  created_at: string;
  fuel_type: FuelType;
  unit: TransactionUnit;
  quantity: number;
  party: string;
  note: string;
}

interface DbSettingsRow {
  depot_name: string;
  petrol_low_alert_cans: number;
  diesel_low_alert_cans: number;
}

function mapDbRowToTransaction(row: DbTransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type,
    date: String(row.tx_date).slice(0, 10),
    createdAt: row.created_at,
    fuelType: row.fuel_type,
    unit: row.unit,
    quantity: Number(row.quantity),
    party: row.party || '',
    note: row.note || '',
  };
}

function validateTransactionInput(
  body: unknown
): { ok: true; data: Omit<Transaction, 'id' | 'createdAt'> } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'အချက်အလက် ပုံစံ မမှန်ကန်ပါ။' };
  }
  const b = body as Record<string, unknown>;
  const type = b.type;
  const date = typeof b.date === 'string' ? b.date.trim() : '';
  const fuelType = b.fuelType;
  const unit = b.unit;
  const quantity = Number(b.quantity);
  const party = typeof b.party === 'string' ? b.party.trim().slice(0, 300) : '';
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 500) : '';

  if (type !== 'incoming' && type !== 'outgoing' && type !== 'transfer') {
    return { ok: false, error: 'လုပ်ဆောင်ချက် အမျိုးအစား မမှန်ကန်ပါ။' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: 'ရက်စွဲ ပုံစံ မမှန်ကန်ပါ။' };
  }
  if (fuelType !== 'petrol' && fuelType !== 'diesel') {
    return { ok: false, error: 'ဆီအမျိုးအစား မမှန်ကန်ပါ။' };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: 'အရေအတွက်သည် ၁ နှင့်အထက် ကိန်းပြည့်ဖြစ်ရပါမည်။' };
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
  if (type === 'transfer') {
    if (unit !== 'can') {
      return { ok: false, error: 'ပြောင်းထည့်ယူနစ် မမှန်ကန်ပါ။' };
    }
    if (quantity > BARREL_TO_CAN) {
      return { ok: false, error: 'တစ်ကြိမ်လျှင် ၁ မှ ၇ ပုံးအတွင်းသာ ပြောင်းထည့်နိုင်ပါသည်။' };
    }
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
      quantity,
      party,
      note,
    },
  };
}

async function fetchStateFromSupabase(supabase: SupabaseClient): Promise<{
  schemaReady: boolean;
  state?: InventoryState;
  error?: string;
}> {
  const [txRes, balRes, setRes] = await Promise.all([
    supabase
      .from('fuel_transactions')
      .select('id, type, tx_date, created_at, fuel_type, unit, quantity, party, note')
      .order('tx_date', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('fuel_balances')
      .select('fuel_type, full_barrels, open_barrel_remaining, loose_cans'),
    supabase
      .from('app_settings')
      .select('depot_name, petrol_low_alert_cans, diesel_low_alert_cans')
      .eq('id', 1)
      .maybeSingle(),
  ]);

  if (
    isSchemaMissingError(txRes.error) ||
    isSchemaMissingError(balRes.error) ||
    isSchemaMissingError(setRes.error)
  ) {
    return {
      schemaReady: false,
      error: 'Supabase တွင် SQL ဇယားများ မဆောက်ရသေးပါ။',
    };
  }

  if (txRes.error || balRes.error || setRes.error) {
    console.error('Supabase fetch error:', txRes.error || balRes.error || setRes.error);
    return {
      schemaReady: true,
      error: 'Supabase မှ အချက်အလက်များ ဖတ်ရှုရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။',
    };
  }

  const transactions = (txRes.data as DbTransactionRow[]).map(mapDbRowToTransaction);
  const recalc = recalculateInventory(transactions);

  const settingsRow = setRes.data as DbSettingsRow | null;
  const settings: AppSettings = settingsRow
    ? {
        depotName: settingsRow.depot_name || DEFAULT_SETTINGS.depotName,
        lowStockAlertCans: {
          petrol: Number(settingsRow.petrol_low_alert_cans ?? DEFAULT_SETTINGS.lowStockAlertCans.petrol),
          diesel: Number(settingsRow.diesel_low_alert_cans ?? DEFAULT_SETTINGS.lowStockAlertCans.diesel),
        },
      }
    : { ...DEFAULT_SETTINGS, lowStockAlertCans: { ...DEFAULT_SETTINGS.lowStockAlertCans } };

  return {
    schemaReady: true,
    state: {
      transactions: recalc.sortedTransactions,
      balances: recalc.ok ? recalc.balances : createEmptyBalances(),
      settings,
    },
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function commitLedgerDirectly(
  supabase: SupabaseClient,
  transactions: Transaction[],
  balances: InventoryState['balances']
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: existingRows, error: selectErr } = await supabase
    .from('fuel_transactions')
    .select('id');

  if (selectErr) {
    console.error('Supabase direct select error:', selectErr.code, selectErr.message);
    return { ok: false, error: 'စာရင်းမှတ်တမ်းများ ဖတ်ရှုရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' };
  }

  const nextIds = new Set(transactions.map((t) => t.id));
  const removedIds = (existingRows || [])
    .map((r: { id: string }) => r.id)
    .filter((id) => !nextIds.has(id));

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('fuel_transactions')
      .delete()
      .in('id', removedIds);
    if (delErr) {
      console.error('Supabase direct delete error:', delErr.code, delErr.message);
      return { ok: false, error: 'စာရင်းဟောင်း ဖျက်သိမ်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' };
    }
  }

  if (transactions.length > 0) {
    const rows = transactions.map((tx) => ({
      id: tx.id,
      type: tx.type,
      tx_date: tx.date,
      created_at: tx.createdAt,
      fuel_type: tx.fuelType,
      unit: tx.unit,
      quantity: tx.quantity,
      party: tx.party || '',
      note: tx.note || '',
    }));

    const { error: upsertErr } = await supabase
      .from('fuel_transactions')
      .upsert(rows, { onConflict: 'id' });
    if (upsertErr) {
      console.error('Supabase direct upsert error:', upsertErr.code, upsertErr.message);
      return { ok: false, error: 'စာရင်းမှတ်တမ်း သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' };
    }
  }

  const now = new Date().toISOString();
  const { error: balErr } = await supabase.from('fuel_balances').upsert(
    [
      {
        fuel_type: 'petrol',
        full_barrels: balances.petrol.fullBarrels,
        open_barrel_remaining: balances.petrol.openBarrelRemaining,
        loose_cans: balances.petrol.looseCans,
        updated_at: now,
      },
      {
        fuel_type: 'diesel',
        full_barrels: balances.diesel.fullBarrels,
        open_barrel_remaining: balances.diesel.openBarrelRemaining,
        loose_cans: balances.diesel.looseCans,
        updated_at: now,
      },
    ],
    { onConflict: 'fuel_type' }
  );

  if (balErr) {
    console.error('Supabase direct balance upsert error:', balErr.code, balErr.message);
    return { ok: false, error: 'လက်ကျန်စာရင်း Update ပြုလုပ်ရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' };
  }

  return { ok: true };
}

async function commitLedgerToSupabase(
  supabase: SupabaseClient,
  transactions: Transaction[],
  settings: AppSettings
): Promise<{ ok: true; state: InventoryState } | { ok: false; status: number; error: string }> {
  const normalized = transactions.map((tx) => ({
    ...tx,
    id: UUID_REGEX.test(tx.id) ? tx.id : randomUUID(),
  }));

  const recalc = recalculateInventory(normalized);
  if (!recalc.ok) {
    return {
      ok: false,
      status: 400,
      error: recalc.error || 'လက်ကျန်စာရင်း အနှုတ်ဖြစ်သွားနိုင်ပါသည်။',
    };
  }

  const { error } = await supabase.rpc('sync_fuel_ledger', {
    p_transactions: recalc.sortedTransactions,
    p_petrol_full: recalc.balances.petrol.fullBarrels,
    p_petrol_open: recalc.balances.petrol.openBarrelRemaining,
    p_petrol_loose: recalc.balances.petrol.looseCans,
    p_diesel_full: recalc.balances.diesel.fullBarrels,
    p_diesel_open: recalc.balances.diesel.openBarrelRemaining,
    p_diesel_loose: recalc.balances.diesel.looseCans,
  });

  if (error) {
    console.error(
      `Supabase sync_fuel_ledger RPC error [${error.code || 'UNKNOWN'}]: ${error.message || ''} ${error.details || ''}`
    );

    const msg = (error.message || '').toLowerCase();
    const isSafeUpdateOrMissingRpc =
      msg.includes('where clause') || isSchemaMissingError(error);

    if (isSafeUpdateOrMissingRpc) {
      const fallback = await commitLedgerDirectly(
        supabase,
        recalc.sortedTransactions,
        recalc.balances
      );
      if (fallback.ok) {
        return {
          ok: true,
          state: {
            transactions: recalc.sortedTransactions,
            balances: recalc.balances,
            settings,
          },
        };
      }
      return {
        ok: false,
        status: 500,
        error: fallback.error,
      };
    }

    return {
      ok: false,
      status: 500,
      error: 'Database Transaction သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။',
    };
  }

  return {
    ok: true,
    state: {
      transactions: recalc.sortedTransactions,
      balances: recalc.balances,
      settings,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/state', async (_req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.json({ configured: false, schemaReady: false });
      return;
    }

    try {
      const result = await fetchStateFromSupabase(supabase);
      if (!result.schemaReady) {
        res.json({ configured: true, schemaReady: false, error: result.error });
        return;
      }
      if (result.error || !result.state) {
        res.status(500).json({ configured: true, schemaReady: true, error: result.error });
        return;
      }
      res.json({ configured: true, schemaReady: true, state: result.state });
    } catch (err) {
      console.error('GET /api/state failed:', err);
      res.status(500).json({
        configured: true,
        schemaReady: true,
        error: 'Supabase ချိတ်ဆက်မှု မအောင်မြင်ပါ။',
      });
    }
  });

  app.post('/api/transactions', async (req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const parsed = validateTransactionInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const result = await withWriteLock(async () => {
      const current = await fetchStateFromSupabase(supabase);
      if (!current.schemaReady || !current.state) {
        return {
          ok: false as const,
          status: 503,
          error: current.error || 'Supabase ချိတ်ဆက်မှု အဆင်သင့်မဖြစ်သေးပါ။',
        };
      }

      const newTx: Transaction = {
        ...parsed.data,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };

      return commitLedgerToSupabase(
        supabase,
        [...current.state.transactions, newTx],
        current.state.settings
      );
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, state: result.state });
  });

  app.put('/api/transactions/:id', async (req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const id = req.params.id;
    const parsed = validateTransactionInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const result = await withWriteLock(async () => {
      const current = await fetchStateFromSupabase(supabase);
      if (!current.schemaReady || !current.state) {
        return {
          ok: false as const,
          status: 503,
          error: current.error || 'Supabase ချိတ်ဆက်မှု အဆင်သင့်မဖြစ်သေးပါ။',
        };
      }

      const target = current.state.transactions.find((t) => t.id === id);
      if (!target) {
        return {
          ok: false as const,
          status: 404,
          error: 'ပြင်ဆင်မည့် စာရင်းမှတ်တမ်းကို ရှာမတွေ့ပါ။',
        };
      }

      const updatedTx: Transaction = {
        ...parsed.data,
        id: target.id,
        createdAt: target.createdAt,
      };
      const nextList = current.state.transactions.map((t) => (t.id === id ? updatedTx : t));

      return commitLedgerToSupabase(supabase, nextList, current.state.settings);
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, state: result.state });
  });

  app.delete('/api/transactions/:id', async (req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const id = req.params.id;

    const result = await withWriteLock(async () => {
      const current = await fetchStateFromSupabase(supabase);
      if (!current.schemaReady || !current.state) {
        return {
          ok: false as const,
          status: 503,
          error: current.error || 'Supabase ချိတ်ဆက်မှု အဆင်သင့်မဖြစ်သေးပါ။',
        };
      }

      const exists = current.state.transactions.some((t) => t.id === id);
      if (!exists) {
        return {
          ok: false as const,
          status: 404,
          error: 'ဖျက်သိမ်းမည့် စာရင်းမှတ်တမ်းကို ရှာမတွေ့ပါ။',
        };
      }

      const nextList = current.state.transactions.filter((t) => t.id !== id);
      return commitLedgerToSupabase(supabase, nextList, current.state.settings);
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, state: result.state });
  });

  app.post('/api/transactions/bulk', async (req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const mode = req.body?.mode === 'append' ? 'append' : 'replace';
    const rawList = Array.isArray(req.body?.transactions) ? req.body.transactions : null;
    if (!rawList) {
      res.status(400).json({ ok: false, error: 'စာရင်းအချက်အလက် ပုံစံ မမှန်ကန်ပါ။' });
      return;
    }

    const validatedList: Transaction[] = [];
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    for (const item of rawList) {
      const parsed = validateTransactionInput(item);
      if (!parsed.ok) {
        res.status(400).json({ ok: false, error: parsed.error });
        return;
      }
      const rawId = typeof item?.id === 'string' && uuidRegex.test(item.id) ? item.id : randomUUID();
      const rawCreatedAt =
        typeof item?.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt))
          ? item.createdAt
          : new Date().toISOString();
      validatedList.push({
        ...parsed.data,
        id: rawId,
        createdAt: rawCreatedAt,
      });
    }

    const result = await withWriteLock(async () => {
      const current = await fetchStateFromSupabase(supabase);
      if (!current.schemaReady || !current.state) {
        return {
          ok: false as const,
          status: 503,
          error: current.error || 'Supabase ချိတ်ဆက်မှု အဆင်သင့်မဖြစ်သေးပါ။',
        };
      }

      const nextList =
        mode === 'append'
          ? [...current.state.transactions, ...validatedList]
          : validatedList;
      return commitLedgerToSupabase(supabase, nextList, current.state.settings);
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, state: result.state });
  });

  app.delete('/api/transactions', async (_req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const result = await withWriteLock(async () => {
      const current = await fetchStateFromSupabase(supabase);
      if (!current.schemaReady || !current.state) {
        return {
          ok: false as const,
          status: 503,
          error: current.error || 'Supabase ချိတ်ဆက်မှု အဆင်သင့်မဖြစ်သေးပါ။',
        };
      }
      return commitLedgerToSupabase(supabase, [], current.state.settings);
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, state: result.state });
  });

  app.put('/api/settings', async (req, res) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({ ok: false, error: 'Supabase ချိတ်ဆက်ထားခြင်း မရှိသေးပါ။' });
      return;
    }

    const depotName =
      typeof req.body?.depotName === 'string' && req.body.depotName.trim()
        ? req.body.depotName.trim().slice(0, 120)
        : DEFAULT_SETTINGS.depotName;
    const petrolAlert = Math.max(
      0,
      Math.floor(Number(req.body?.lowStockAlertCans?.petrol ?? DEFAULT_SETTINGS.lowStockAlertCans.petrol))
    );
    const dieselAlert = Math.max(
      0,
      Math.floor(Number(req.body?.lowStockAlertCans?.diesel ?? DEFAULT_SETTINGS.lowStockAlertCans.diesel))
    );

    const { error } = await supabase.from('app_settings').upsert({
      id: 1,
      depot_name: depotName,
      petrol_low_alert_cans: petrolAlert,
      diesel_low_alert_cans: dieselAlert,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      console.error('PUT /api/settings error:', error);
      res.status(500).json({ ok: false, error: 'သတ်မှတ်ချက်များ သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' });
      return;
    }

    res.json({
      ok: true,
      settings: {
        depotName,
        lowStockAlertCans: {
          petrol: petrolAlert,
          diesel: dieselAlert,
        },
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
