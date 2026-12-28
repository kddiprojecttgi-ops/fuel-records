import React, { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import type { AppSettings, InventoryState, PageId, Transaction } from './types/inventory.ts';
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

export default function App() {
  const [state, setState] = useState<InventoryState>(() => loadInventoryState());
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    saveInventoryState(state);
  }, [state]);

  const commitTransactions = (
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

  const handleAddTransaction = (
    txInput: Omit<Transaction, 'id' | 'createdAt'>
  ): { ok: boolean; error?: string } => {
    const newTx: Transaction = {
      ...txInput,
      id: generateTransactionId(),
      createdAt: new Date().toISOString(),
    };
    return commitTransactions([...state.transactions, newTx]);
  };

  const handleUpdateTransaction = (updatedTx: Transaction): { ok: boolean; error?: string } => {
    const nextList = state.transactions.map((t) => (t.id === updatedTx.id ? updatedTx : t));
    return commitTransactions(nextList);
  };

  const handleDeleteTransaction = (id: string): { ok: boolean; error?: string } => {
    const nextList = state.transactions.filter((t) => t.id !== id);
    return commitTransactions(nextList);
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({
      ...prev,
      settings,
    }));
  };

  const handleImportTransactions = (txs: Transaction[]): { ok: boolean; error?: string } => {
    return commitTransactions(txs);
  };

  const handleLoadSampleData = () => {
    const samples = createSampleTransactions();
    commitTransactions([...state.transactions, ...samples]);
  };

  const handleClearAllData = () => {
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
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden text-right text-xs text-slate-500 sm:block">
              <div className="font-semibold text-slate-700">{state.settings.depotName}</div>
              <div className="font-mono-num">{formatDisplayDate(getTodayDateString())}</div>
            </div>
            {activePage !== 'incoming' && (
              <button
                type="button"
                onClick={() => setActivePage('incoming')}
                className="min-h-[40px] rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap sm:text-sm"
              >
                + ဆီအဝင်
              </button>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6 lg:p-8">
          {activePage === 'dashboard' && (
            <DashboardPage
              balances={state.balances}
              transactions={state.transactions}
              settings={state.settings}
              onNavigate={setActivePage}
              onLoadSampleData={handleLoadSampleData}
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
