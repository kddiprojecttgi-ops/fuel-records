import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Menu, RefreshCw, WifiOff } from 'lucide-react';
import type { AppSettings, InventoryState, PageId, Transaction } from './types/inventory.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import {
  createEmptyBalances,
  formatDisplayDate,
  getTodayDateString,
  recalculateInventory,
} from './utils/inventoryEngine.ts';
import {
  createSampleTransactions,
  generateTransactionId,
  loadInventoryState,
  saveInventoryState,
} from './utils/storage.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { DashboardPage } from './components/DashboardPage.tsx';
import { IncomingPage } from './components/IncomingPage.tsx';
import { OutgoingPage } from './components/OutgoingPage.tsx';
import { TransferPage } from './components/TransferPage.tsx';
import { BalancePage } from './components/BalancePage.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { ReportsPage } from './components/ReportsPage.tsx';
import { SettingsPage } from './components/SettingsPage.tsx';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'ပင်မစာမျက်နှာ',
  incoming: 'ဆီအဝင်စာရင်း',
  outgoing: 'ဆီအထွက်စာရင်း',
  transfer: 'ပီပါမှ ပုံးပြောင်းထည့်ခြင်း',
  balance: 'လက်ကျန်စာရင်း',
  history: 'စာရင်းမှတ်တမ်း',
  reports: 'အစီရင်ခံစာ',
  settings: 'သတ်မှတ်ချက်များ',
};

interface CloudStatus {
  loading: boolean;
  configured: boolean;
  schemaReady: boolean;
  error?: string;
}

export default function App() {
  const [state, setState] = useState<InventoryState>(() => loadInventoryState());
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cloud, setCloud] = useState<CloudStatus>({
    loading: true,
    configured: false,
    schemaReady: false,
  });
  const [reloadState, setReloadState] = useState<{ active: boolean; percent: number }>({
    active: false,
    percent: 0,
  });
  const reloadTimerRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();

  const isCloudConnected = cloud.configured && cloud.schemaReady;

  const fetchCloudState = useCallback(async () => {
    setCloud((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch('/api/state');
      const data = (await res.json()) as {
        configured?: boolean;
        schemaReady?: boolean;
        state?: InventoryState;
        error?: string;
      };
      if (data.configured && data.schemaReady && data.state) {
        setState(data.state);
        saveInventoryState(data.state);
        setCloud({
          loading: false,
          configured: true,
          schemaReady: true,
        });
      } else {
        setCloud({
          loading: false,
          configured: Boolean(data.configured),
          schemaReady: Boolean(data.schemaReady),
          error: data.error,
        });
      }
    } catch {
      setCloud({
        loading: false,
        configured: false,
        schemaReady: false,
        error: 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရနိုင်ပါ။',
      });
    }
  }, []);

  useEffect(() => {
    void fetchCloudState();
  }, [fetchCloudState]);

  useEffect(() => {
    return () => {
      if (reloadTimerRef.current !== null) {
        window.clearInterval(reloadTimerRef.current);
      }
    };
  }, []);

  const handlePageReload = async () => {
    if (reloadState.active) return;

    if (reloadTimerRef.current !== null) {
      window.clearInterval(reloadTimerRef.current);
    }

    setReloadState({ active: true, percent: 8 });
    reloadTimerRef.current = window.setInterval(() => {
      setReloadState((prev) => {
        if (!prev.active || prev.percent >= 88) return prev;
        const step = prev.percent < 45 ? 9 : prev.percent < 72 ? 5 : 2;
        return { ...prev, percent: Math.min(88, prev.percent + step) };
      });
    }, 45);

    const minAnimDelay = new Promise((resolve) => window.setTimeout(resolve, 420));
    await Promise.all([fetchCloudState(), minAnimDelay]);

    if (!isCloudConnected) {
      setState(loadInventoryState());
    }

    if (reloadTimerRef.current !== null) {
      window.clearInterval(reloadTimerRef.current);
      reloadTimerRef.current = null;
    }

    setReloadState({ active: true, percent: 100 });
    window.setTimeout(() => {
      setReloadState({ active: false, percent: 0 });
    }, 280);
  };

  useEffect(() => {
    saveInventoryState(state);
  }, [state]);

  const commitLocalTransactions = (
    nextTransactions: Transaction[]
  ): { ok: boolean; error?: string } => {
    const recalc = recalculateInventory(nextTransactions);
    if (!recalc.ok) {
      return { ok: false, error: recalc.error };
    }
    setState((prev) => ({
      ...prev,
      transactions: recalc.sortedTransactions,
      balances: recalc.balances,
    }));
    return { ok: true };
  };

  const handleAddTransaction = async (
    txInput: Omit<Transaction, 'id' | 'createdAt'>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isCloudConnected) {
      try {
        const res = await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(txInput),
        });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState; error?: string };
        if (data.ok && data.state) {
          setState(data.state);
          return { ok: true };
        }
        return { ok: false, error: data.error || 'သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' };
      } catch {
        return { ok: false, error: 'Supabase ဆာဗာသို့ ချိတ်ဆက်၍ မရနိုင်ပါ။' };
      }
    }

    const newTx: Transaction = {
      ...txInput,
      id: generateTransactionId(),
      createdAt: new Date().toISOString(),
    };
    return commitLocalTransactions([...state.transactions, newTx]);
  };

  const handleUpdateTransaction = async (
    updatedTx: Transaction
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isCloudConnected) {
      try {
        const res = await fetch(`/api/transactions/${encodeURIComponent(updatedTx.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedTx),
        });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState; error?: string };
        if (data.ok && data.state) {
          setState(data.state);
          return { ok: true };
        }
        return { ok: false, error: data.error || 'ပြင်ဆင်မှု မအောင်မြင်ပါ။' };
      } catch {
        return { ok: false, error: 'Supabase ဆာဗာသို့ ချိတ်ဆက်၍ မရနိုင်ပါ။' };
      }
    }

    const nextList = state.transactions.map((t) => (t.id === updatedTx.id ? updatedTx : t));
    return commitLocalTransactions(nextList);
  };

  const handleDeleteTransaction = async (
    id: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isCloudConnected) {
      try {
        const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState; error?: string };
        if (data.ok && data.state) {
          setState(data.state);
          return { ok: true };
        }
        return { ok: false, error: data.error || 'ဖျက်သိမ်း၍ မရနိုင်ပါ။' };
      } catch {
        return { ok: false, error: 'Supabase ဆာဗာသို့ ချိတ်ဆက်၍ မရနိုင်ပါ။' };
      }
    }

    const nextList = state.transactions.filter((t) => t.id !== id);
    return commitLocalTransactions(nextList);
  };

  const handleUpdateSettings = async (settings: AppSettings): Promise<void> => {
    if (isCloudConnected) {
      try {
        const res = await fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        });
        const data = (await res.json()) as { ok: boolean; settings?: AppSettings };
        if (data.ok && data.settings) {
          setState((prev) => ({ ...prev, settings: data.settings! }));
          return;
        }
      } catch {
        // Fallback to local update if offline
      }
    }

    setState((prev) => ({
      ...prev,
      settings,
    }));
  };

  const handleImportTransactions = async (
    txs: Transaction[]
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isCloudConnected) {
      try {
        const res = await fetch('/api/transactions/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'replace', transactions: txs }),
        });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState; error?: string };
        if (data.ok && data.state) {
          setState(data.state);
          return { ok: true };
        }
        return { ok: false, error: data.error || 'တင်သွင်းမှု မအောင်မြင်ပါ။' };
      } catch {
        return { ok: false, error: 'Supabase ဆာဗာသို့ ချိတ်ဆက်၍ မရနိုင်ပါ။' };
      }
    }

    return commitLocalTransactions(txs);
  };

  const handleLoadSampleData = async (): Promise<void> => {
    const samples = createSampleTransactions();
    if (isCloudConnected) {
      try {
        const res = await fetch('/api/transactions/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'append', transactions: samples }),
        });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState };
        if (data.ok && data.state) {
          setState(data.state);
          return;
        }
      } catch {
        // Fallback
      }
    }
    commitLocalTransactions([...state.transactions, ...samples]);
  };

  const handleClearAllData = async (): Promise<void> => {
    if (isCloudConnected) {
      try {
        const res = await fetch('/api/transactions', { method: 'DELETE' });
        const data = (await res.json()) as { ok: boolean; state?: InventoryState };
        if (data.ok && data.state) {
          setState(data.state);
          return;
        }
      } catch {
        // Fallback
      }
    }
    setState((prev) => ({
      ...prev,
      transactions: [],
      balances: createEmptyBalances(),
    }));
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        depotName={state.settings.depotName}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="မီနူးဖွင့်ရန်"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                {PAGE_TITLES[activePage]}
              </h1>
              {activePage === 'dashboard' && (
                <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                  {cloud.loading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-600" />
                      <span className="truncate font-medium text-blue-700">
                        Database ချိတ်ဆက်မှု စစ်ဆေးနေပါသည်...
                      </span>
                    </>
                  ) : isCloudConnected ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="truncate font-medium text-emerald-700">
                        Supabase Cloud Database ချိတ်ဆက်ပြီး
                      </span>
                    </>
                  ) : cloud.configured ? (
                    <>
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="truncate font-medium text-amber-700">
                        Supabase SQL Schema Run ရန် လိုအပ်ပါသည်
                      </span>
                    </>
                  ) : (
                    <>
                      <Database className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="truncate font-medium text-slate-600">
                        Local Storage အသုံးပြုနေသည် (Supabase မချိတ်ဆက်ရသေးပါ)
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden text-right text-xs text-slate-500 sm:block">
              <div className="font-semibold text-slate-700">{state.settings.depotName}</div>
              <div className="font-mono-num">{formatDisplayDate(getTodayDateString())}</div>
            </div>
            <button
              type="button"
              onClick={() => void handlePageReload()}
              disabled={reloadState.active}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-75 whitespace-nowrap sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${reloadState.active ? 'animate-spin' : ''}`}
              />
              <span>
                {reloadState.active ? (
                  <span className="font-mono-num">{reloadState.percent}%</span>
                ) : (
                  'စာမျက်နှာပြန်တင်ရန်'
                )}
              </span>
            </button>
          </div>
        </header>

        {reloadState.active && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      စာမျက်နှာ ပြန်လည်တင်နေပါသည်
                    </div>
                    <div className="text-xs text-slate-500">
                      စာရင်းအချက်အလက်များ စစ်ဆေးနေပါသည်...
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-xl font-bold text-blue-700">
                  {reloadState.percent}%
                </div>
              </div>

              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-[width] duration-100 ease-out"
                  style={{ width: `${reloadState.percent}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6 lg:p-8">
          {!isOnline && (
            <div className="no-print mb-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                အင်တာနက် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည် — Offline အခြေအနေဖြင့် ယာယီအသုံးပြုနေပါသည်
              </span>
            </div>
          )}
          {!cloud.loading && !isCloudConnected && (
            <div className="no-print mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  {!cloud.configured ? (
                    <span>
                      Supabase Cloud နှင့် ချိတ်ဆက်ရန် AI Studio ၏ Secrets ထဲတွင်{' '}
                      <code className="font-mono-num font-semibold">SUPABASE_URL</code> နှင့်{' '}
                      <code className="font-mono-num font-semibold">SUPABASE_SERVICE_ROLE_KEY</code>{' '}
                      တို့ကို ထည့်သွင်းပေးပါ။ (လောလောဆယ် Browser Local Storage ဖြင့် ယာယီအသုံးပြုနိုင်ပါသည်)
                    </span>
                  ) : (
                    <span>
                      Supabase ချိတ်ဆက်ထားပြီးဖြစ်သော်လည်း SQL Editor တွင်{' '}
                      <code className="font-mono-num font-semibold">supabase/schema.sql</code> ကို Run
                      ပေးရန် လိုအပ်နေပါသည်။
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchCloudState()}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ပြန်လည်စစ်ဆေးရန်</span>
              </button>
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              balances={state.balances}
              transactions={state.transactions}
              settings={state.settings}
              onNavigate={setActivePage}
              onLoadSampleData={() => void handleLoadSampleData()}
            />
          )}
          {activePage === 'incoming' && (
            <IncomingPage
              balances={state.balances}
              transactions={state.transactions}
              onAddTransaction={handleAddTransaction}
            />
          )}
          {activePage === 'outgoing' && (
            <OutgoingPage
              balances={state.balances}
              transactions={state.transactions}
              onAddTransaction={handleAddTransaction}
            />
          )}
          {activePage === 'transfer' && (
            <TransferPage
              balances={state.balances}
              transactions={state.transactions}
              onAddTransaction={handleAddTransaction}
            />
          )}
          {activePage === 'balance' && (
            <BalancePage
              balances={state.balances}
              settings={state.settings}
              onNavigate={setActivePage}
            />
          )}
          {activePage === 'history' && (
            <HistoryPage
              transactions={state.transactions}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}
          {activePage === 'reports' && (
            <ReportsPage
              balances={state.balances}
              transactions={state.transactions}
              settings={state.settings}
            />
          )}
          {activePage === 'settings' && (
            <SettingsPage
              state={state}
              cloudStatus={{
                loading: cloud.loading,
                configured: cloud.configured,
                schemaReady: cloud.schemaReady,
              }}
              onRecheckCloud={fetchCloudState}
              onUpdateSettings={handleUpdateSettings}
              onImportTransactions={handleImportTransactions}
              onLoadSampleData={handleLoadSampleData}
              onClearAllData={handleClearAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
