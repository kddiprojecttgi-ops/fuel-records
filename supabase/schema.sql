-- ဆီပုံးစာရင်း စီမံခန့်ခွဲမှုစနစ် (Fuel Barrel & Container Inventory System)
-- Supabase PostgreSQL Schema & Transactional RPC
-- Supabase Dashboard -> SQL Editor တွင် Run နှိပ်ပါ

-- 1. လက်ကျန်စာရင်း ဇယား (ဓာတ်ဆီ နှင့် ဒီဇယ် သီးခြား)
CREATE TABLE IF NOT EXISTS public.fuel_balances (
  fuel_type TEXT PRIMARY KEY CHECK (fuel_type IN ('petrol', 'diesel')),
  full_barrels INTEGER NOT NULL DEFAULT 0 CHECK (full_barrels >= 0),
  open_barrel_remaining INTEGER NOT NULL DEFAULT 0 CHECK (open_barrel_remaining >= 0 AND open_barrel_remaining < 7),
  loose_cans INTEGER NOT NULL DEFAULT 0 CHECK (loose_cans >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.fuel_balances (fuel_type, full_barrels, open_barrel_remaining, loose_cans)
VALUES
  ('petrol', 0, 0, 0),
  ('diesel', 0, 0, 0)
ON CONFLICT (fuel_type) DO NOTHING;

-- 2. စာရင်းမှတ်တမ်း ဇယား (Transaction History)
CREATE TABLE IF NOT EXISTS public.fuel_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('incoming', 'outgoing', 'transfer')),
  tx_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fuel_type TEXT NOT NULL CHECK (fuel_type IN ('petrol', 'diesel')),
  unit TEXT NOT NULL CHECK (unit IN ('barrel', 'can', 'full_barrel', 'open_barrel', 'loose_can')),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  party TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_fuel_transactions_date
  ON public.fuel_transactions (tx_date, created_at);

CREATE INDEX IF NOT EXISTS idx_fuel_transactions_fuel
  ON public.fuel_transactions (fuel_type);

-- 3. စနစ်သတ်မှတ်ချက် ဇယား
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  depot_name TEXT NOT NULL DEFAULT 'ပင်မဆီဂိုဒေါင်',
  petrol_low_alert_cans INTEGER NOT NULL DEFAULT 7 CHECK (petrol_low_alert_cans >= 0),
  diesel_low_alert_cans INTEGER NOT NULL DEFAULT 7 CHECK (diesel_low_alert_cans >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id, depot_name, petrol_low_alert_cans, diesel_low_alert_cans)
VALUES (1, 'ပင်မဆီဂိုဒေါင်', 7, 7)
ON CONFLICT (id) DO NOTHING;

-- 4. Row Level Security (Server Service Role Key မှသာ ဝင်ရောက်နိုင်စေရန်)
ALTER TABLE public.fuel_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- 5. Database Transaction ဖြင့် စာရင်းမှတ်တမ်းနှင့် လက်ကျန်စာရင်းကို တစ်ပြိုင်နက်တည်း Update လုပ်သည့် Function
CREATE OR REPLACE FUNCTION public.sync_fuel_ledger(
  p_transactions JSONB,
  p_petrol_full INTEGER,
  p_petrol_open INTEGER,
  p_petrol_loose INTEGER,
  p_diesel_full INTEGER,
  p_diesel_open INTEGER,
  p_diesel_loose INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Lock balance rows to prevent concurrent race conditions
  PERFORM 1
  FROM public.fuel_balances
  WHERE fuel_type IN ('petrol', 'diesel')
  FOR UPDATE;

  -- Replace transaction ledger atomically inside the same transaction (WHERE clause required by Supabase pg_safeupdate)
  DELETE FROM public.fuel_transactions WHERE id IS NOT NULL;

  IF p_transactions IS NOT NULL AND jsonb_array_length(p_transactions) > 0 THEN
    INSERT INTO public.fuel_transactions (
      id,
      type,
      tx_date,
      created_at,
      fuel_type,
      unit,
      quantity,
      party,
      note
    )
    SELECT
      (item->>'id')::UUID,
      item->>'type',
      (item->>'date')::DATE,
      (item->>'createdAt')::TIMESTAMPTZ,
      item->>'fuelType',
      item->>'unit',
      (item->>'quantity')::INTEGER,
      COALESCE(item->>'party', ''),
      COALESCE(item->>'note', '')
    FROM jsonb_array_elements(p_transactions) AS item;
  END IF;

  -- Update petrol & diesel balances atomically
  INSERT INTO public.fuel_balances (fuel_type, full_barrels, open_barrel_remaining, loose_cans, updated_at)
  VALUES
    ('petrol', p_petrol_full, p_petrol_open, p_petrol_loose, NOW()),
    ('diesel', p_diesel_full, p_diesel_open, p_diesel_loose, NOW())
  ON CONFLICT (fuel_type) DO UPDATE SET
    full_barrels = EXCLUDED.full_barrels,
    open_barrel_remaining = EXCLUDED.open_barrel_remaining,
    loose_cans = EXCLUDED.loose_cans,
    updated_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.sync_fuel_ledger(JSONB, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_fuel_ledger(JSONB, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) TO service_role;

NOTIFY pgrst, 'reload schema';
