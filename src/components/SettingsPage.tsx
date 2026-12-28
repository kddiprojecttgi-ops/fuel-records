import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Download,
  RefreshCw,
  Save,
  Server,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import schemaSql from '../../supabase/schema.sql?raw';
import type { AppSettings, InventoryState, Transaction } from '../types/inventory.ts';
import { BARREL_TO_CAN } from '../utils/inventoryEngine.ts';
import { sanitizeImportedTransactions, sanitizeSettingsInput } from '../utils/storage.ts';

export interface CloudConnectionStatus {
  loading: boolean;
  configured: boolean;
  schemaReady: boolean;
  apiReachable?: boolean;
  error?: string;
}

interface SettingsPageProps {
  state: InventoryState;
  cloudStatus: CloudConnectionStatus;
  onRecheckCloud: () => Promise<void>;
  onUpdateSettings: (settings: AppSettings) => Promise<{ ok: boolean; error?: string }>;
  onImportTransactions: (txs: Transaction[]) => Promise<{ ok: boolean; error?: string }>;
  onLoadSampleData: () => Promise<{ ok: boolean; error?: string }>;
  onClearAllData: () => Promise<{ ok: boolean; error?: string }>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
  cloudStatus,
  onRecheckCloud,
  onUpdateSettings,
  onImportTransactions,
  onLoadSampleData,
  onClearAllData,
}) => {
  const [depotName, setDepotName] = useState(state.settings.depotName);
  const [petrolThreshold, setPetrolThreshold] = useState(
    String(state.settings.lowStockAlertCans.petrol)
  );
  const [dieselThreshold, setDieselThreshold] = useState(
    String(state.settings.lowStockAlertCans.diesel)
  );
  const [openSections, setOpenSections] = useState({
    general: false,
    rules: false,
    supabase: false,
    backup: false,
  });
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sqlTimerRef = useRef<number | null>(null);
  const envTimerRef = useRef<number | null>(null);
  const isCloudConnected =
    cloudStatus.configured && cloudStatus.schemaReady && !cloudStatus.error;

  useEffect(() => {
    return () => {
      if (sqlTimerRef.current !== null) window.clearTimeout(sqlTimerRef.current);
      if (envTimerRef.current !== null) window.clearTimeout(envTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setDepotName(state.settings.depotName);
    setPetrolThreshold(String(state.settings.lowStockAlertCans.petrol));
    setDieselThreshold(String(state.settings.lowStockAlertCans.diesel));
  }, [state.settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFeedback(null);
    const pNum = Math.max(0, Math.floor(Number(petrolThreshold) || 0));
    const dNum = Math.max(0, Math.floor(Number(dieselThreshold) || 0));
    setBusy(true);
    try {
      const res = await onUpdateSettings({
        depotName: depotName.trim() || 'ပင်မဆီဂိုဒေါင်',
        lowStockAlertCans: {
          petrol: pNum,
          diesel: dNum,
        },
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'သတ်မှတ်ချက်များကို သိမ်းဆည်းပြီးပါပြီ။' });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'သတ်မှတ်ချက်များ သိမ်းဆည်းရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedSql(true);
      if (sqlTimerRef.current !== null) window.clearTimeout(sqlTimerRef.current);
      sqlTimerRef.current = window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Clipboard သို့ ကူးယူ၍ မရနိုင်ပါ။ SQL ဖိုင်ကို ဒေါင်းလုဒ်ဆွဲ၍ အသုံးပြုနိုင်ပါသည်။',
      });
    }
  };

  const handleCopyEnvName = async (varName: string) => {
    try {
      await navigator.clipboard.writeText(varName);
      setCopiedKey(varName);
      if (envTimerRef.current !== null) window.clearTimeout(envTimerRef.current);
      envTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([schemaSql], { type: 'text/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase-fuel-schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      transactions: state.transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuel-inventory-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || busy) return;
    setFeedback(null);
    setBusy(true);
    try {
      if (file.size > 2 * 1024 * 1024) {
        setFeedback({ type: 'error', message: 'ဖိုင်အရွယ်အစား 2MB ထက် မကျော်ရပါ။' });
        return;
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        transactions?: unknown;
        settings?: unknown;
      };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
        setFeedback({ type: 'error', message: 'ဖိုင်ပုံစံ မမှန်ကန်ပါ။' });
        return;
      }
      const sanitizedTxs = sanitizeImportedTransactions(parsed.transactions);
      if (!sanitizedTxs.ok) {
        setFeedback({ type: 'error', message: sanitizedTxs.error });
        return;
      }
      const res = await onImportTransactions(sanitizedTxs.transactions);
      if (res.ok) {
        let settingsError: string | undefined;
        if (parsed.settings && typeof parsed.settings === 'object') {
          const cleanSettings = sanitizeSettingsInput(parsed.settings);
          const settingsRes = await onUpdateSettings(cleanSettings);
          if (settingsRes.ok) {
            setDepotName(cleanSettings.depotName);
            setPetrolThreshold(String(cleanSettings.lowStockAlertCans.petrol));
            setDieselThreshold(String(cleanSettings.lowStockAlertCans.diesel));
          } else {
            settingsError = settingsRes.error;
          }
        }
        setFeedback({
          type: settingsError ? 'error' : 'success',
          message: settingsError
            ? `စာရင်း ${sanitizedTxs.transactions.length} ခု တင်သွင်းပြီးသော်လည်း သတ်မှတ်ချက် သိမ်းဆည်းမှု မအောင်မြင်ပါ: ${settingsError}`
            : `အရန်ဖိုင်မှ စာရင်း ${sanitizedTxs.transactions.length} ခုကို ပြန်လည်တင်သွင်းပြီးပါပြီ။`,
        });
      } else {
        setFeedback({ type: 'error', message: res.error || 'တင်သွင်းမှု မအောင်မြင်ပါ။' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'JSON ဖိုင် ဖတ်ရှုရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3.5 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* General Settings */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => toggleSection('general')}
          aria-expanded={openSections.general}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">
                လုပ်ငန်းနှင့် သတိပေးချက် သတ်မှတ်ချက်များ
              </h2>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {state.settings.depotName} · လက်ကျန်နည်း သတိပေးချက် (ဓာတ်ဆီ{' '}
                {state.settings.lowStockAlertCans.petrol} / ဒီဇယ်{' '}
                {state.settings.lowStockAlertCans.diesel} ပုံး)
              </p>
            </div>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
              openSections.general ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </button>

        {openSections.general && (
          <form
            onSubmit={handleSaveSettings}
            className="border-t border-slate-100 px-5 py-5 sm:px-6"
          >
            <p className="text-xs text-slate-500">
              ဆီဂိုဒေါင်အမည်နှင့် လက်ကျန်နည်းကြောင်း သတိပေးမည့် ပမာဏကို ပြင်ဆင်နိုင်ပါသည်
            </p>

            <div className="mt-4 space-y-5">
              <div>
                <label htmlFor="depot-name" className="block text-sm font-semibold text-slate-700">
                  ဆီဂိုဒေါင် / လုပ်ငန်းအမည်
                </label>
                <input
                  id="depot-name"
                  type="text"
                  value={depotName}
                  onChange={(e) => setDepotName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="petrol-alert"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    ဓာတ်ဆီ အနည်းဆုံးသတိပေးချက် (ပုံး)
                  </label>
                  <input
                    id="petrol-alert"
                    type="number"
                    min={0}
                    step={1}
                    value={petrolThreshold}
                    onChange={(e) => setPetrolThreshold(e.target.value)}
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="diesel-alert"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    ဒီဇယ် အနည်းဆုံးသတိပေးချက် (ပုံး)
                  </label>
                  <input
                    id="diesel-alert"
                    type="number"
                    min={0}
                    step={1}
                    value={dieselThreshold}
                    onChange={(e) => setDieselThreshold(e.target.value)}
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[46px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{busy ? 'သိမ်းဆည်းနေပါသည်...' : 'သတ်မှတ်ချက်များ သိမ်းဆည်းမည်'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* System Calculation Rules */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => toggleSection('rules')}
          aria-expanded={openSections.rules}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 sm:px-6"
        >
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">စနစ်တွက်ချက်မှု စည်းမျဉ်းများ</h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              ပီပါ ၁ လုံး = ပုံး {BARREL_TO_CAN} ပုံး · ဓာတ်ဆီ / ဒီဇယ် သီးခြားတွက်ချက်မှု
            </p>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
              openSections.rules ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </button>

        {openSections.rules && (
          <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
            <ul className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">ပီပါနှင့် ပုံးအချိုး</span>
                <span className="font-mono-num font-bold text-blue-700">
                  ပီပါ ၁ လုံး = ပုံး {BARREL_TO_CAN} ပုံး
                </span>
              </li>
              <li className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">ဆီအမျိုးအစား</span>
                <span className="font-semibold text-slate-900">ဓာတ်ဆီ · ဒီဇယ် (သီးခြားစီ)</span>
              </li>
              <li className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">လီတာတွက်ချက်မှု</span>
                <span className="font-semibold text-slate-900">မသုံးပါ (ပီပါ/ပုံးသာ)</span>
              </li>
              <li className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-500">ပြောင်းထည့်မှု ဦးစားပေး</span>
                <span className="font-semibold text-slate-900">ပီပါအဖွင့်ကို အရင်သုံး</span>
              </li>
              <li className="flex items-start justify-between">
                <span className="text-slate-500">လက်ကျန်ကန့်သတ်ချက်</span>
                <span className="font-semibold text-slate-900">အနှုတ်ဖြစ်ခွင့်မပြု</span>
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* Supabase SQL Setup & Configuration */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => toggleSection('supabase')}
          aria-expanded={openSections.supabase}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Server className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">
                Supabase SQL Setup &amp; Configuration
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {isCloudConnected
                  ? 'Supabase Cloud Database ချိတ်ဆက်ပြီး'
                  : 'Cloud Database ချိတ်ဆက်မှုနှင့် SQL ဖွဲ့စည်းပုံ'}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
              openSections.supabase ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </button>

        {openSections.supabase && (
          <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <p className="text-xs text-slate-500">
                Cloud Database ချိတ်ဆက်မှု အခြေအနေနှင့် Supabase SQL Editor တွင် ထည့်သွင်းရမည့် SQL
                ဖွဲ့စည်းပုံ
              </p>
              <button
                type="button"
                onClick={() => void onRecheckCloud()}
                disabled={cloudStatus.loading}
                className="flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${cloudStatus.loading ? 'animate-spin' : ''}`}
                />
                <span>ချိတ်ဆက်မှု ပြန်လည်စစ်ဆေးရန်</span>
              </button>
            </div>

            {cloudStatus.error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{cloudStatus.error}</span>
              </div>
            )}

            {/* 2-Step Configuration Checklist */}
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    ၁။ Server Environment Variables (AI Studio / Vercel)
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      cloudStatus.configured ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {cloudStatus.configured ? 'ချိတ်ဆက်ပြီး' : 'ထည့်သွင်းရန်လိုအပ်'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  AI Studio ၏ <strong>Settings → Secrets</strong> သို့မဟုတ် Vercel တွင် Deploy လုပ်ပါက{' '}
                  <strong>Vercel Project → Settings → Environment Variables</strong> ထဲတွင် အောက်ပါ Key
                  ၂ ခုကို ထည့်သွင်းပြီး <strong>Redeploy</strong> ပြုလုပ်ပေးပါ (Server မှသာ လုံခြုံစွာ
                  ဖတ်ရှုပါသည်)။
                </p>
                <div className="mt-3 space-y-2">
                  {['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].map((envName) => (
                    <div
                      key={envName}
                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2"
                    >
                      <code className="font-mono-num text-xs font-semibold text-slate-800">
                        {envName}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyEnvName(envName)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                      >
                        {copiedKey === envName ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>ကူးပြီး</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>ကူးယူရန်</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    ၂။ Supabase SQL Schema Run ခြင်း
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      cloudStatus.schemaReady ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {cloudStatus.schemaReady ? 'ဇယားများ အဆင်သင့်ဖြစ်ပြီး' : 'SQL Run ရန်လိုအပ်'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Supabase Dashboard ရှိ <strong>SQL Editor → New query</strong> ထဲသို့ အောက်ပါ SQL
                  ကုဒ်များကို ကူးထည့်ပြီး <strong>Run</strong> နှိပ်ပါ။
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                  <li>
                    • <code className="font-mono-num font-semibold">fuel_balances</code> —
                    ဓာတ်ဆီ/ဒီဇယ် လက်ကျန် ၃ မျိုး
                  </li>
                  <li>
                    • <code className="font-mono-num font-semibold">fuel_transactions</code> —
                    အဝင်/အထွက်/ပြောင်းထည့် မှတ်တမ်း
                  </li>
                  <li>
                    • <code className="font-mono-num font-semibold">app_settings</code> —
                    ဂိုဒေါင်အမည်နှင့် သတိပေးချက်
                  </li>
                  <li>
                    • <code className="font-mono-num font-semibold">sync_fuel_ledger</code> —
                    Database Transaction RPC
                  </li>
                </ul>
              </div>
            </div>

            {/* SQL Script Block */}
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-900 text-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-xs font-semibold text-blue-300">
                    supabase/schema.sql
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSqlPreview((v) => !v)}
                    className="text-xs font-medium text-slate-300 underline underline-offset-4 hover:text-white"
                  >
                    {showSqlPreview ? 'SQL ခေါက်သိမ်းရန်' : 'SQL ကြည့်ရှုရန်'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSql}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.sql ဒေါင်းလုဒ်</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySql()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    {copiedSql ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>SQL ကူးယူပြီးပါပြီ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>SQL ကူးယူရန်</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showSqlPreview && (
                <pre className="font-mono-num max-h-[340px] overflow-auto p-4 text-xs leading-relaxed text-slate-200">
                  <code>{schemaSql}</code>
                </pre>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Backup & Data Tools */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => toggleSection('backup')}
          aria-expanded={openSections.backup}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Database className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">
                စာရင်းအချက်အလက် အရန်သိမ်းဆည်းခြင်းနှင့် စီမံခန့်ခွဲခြင်း
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                စာရင်းမှတ်တမ်း {state.transactions.length} ခု (
                {isCloudConnected ? 'Supabase Cloud Database' : 'Local Storage'})
              </p>
            </div>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
              openSections.backup ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </button>

        {openSections.backup && (
          <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
            <p className="text-xs text-slate-500">
              စာရင်းမှတ်တမ်း {state.transactions.length} ခုကို{' '}
              {isCloudConnected ? 'Supabase Cloud Database' : 'ဘရောက်ဆာ Local Storage'} တွင်
              သိမ်းဆည်းထားပါသည်
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                <span>JSON အရန်ဖိုင် ဒေါင်းလုဒ်ဆွဲရန်</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>အရန်ဖိုင်မှ ပြန်လည်တင်သွင်းရန်</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (busy) return;
                  setFeedback(null);
                  setBusy(true);
                  try {
                    const res = await onLoadSampleData();
                    setFeedback(
                      res.ok
                        ? { type: 'success', message: 'နမူနာစာရင်းများ ထည့်သွင်းပြီးပါပြီ။' }
                        : {
                            type: 'error',
                            message: res.error || 'နမူနာစာရင်း ထည့်သွင်းမှု မအောင်မြင်ပါ။',
                          }
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex min-h-[44px] items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>နမူနာစာရင်း ထည့်သွင်းရန်</span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClear(true)}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>စာရင်းအားလုံး ဖျက်သိမ်းရန်</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <span className="text-xs font-semibold text-red-900">
                    အားလုံးဖျက်မည်မှာ သေချာပါသလား။
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (busy) return;
                      setFeedback(null);
                      setBusy(true);
                      try {
                        const res = await onClearAllData();
                        if (res.ok) {
                          setConfirmClear(false);
                          setFeedback({
                            type: 'success',
                            message: 'စာရင်းအားလုံးကို ရှင်းလင်းပြီးပါပြီ။',
                          });
                        } else {
                          setFeedback({
                            type: 'error',
                            message: res.error || 'စာရင်းအားလုံး ဖျက်သိမ်းမှု မအောင်မြင်ပါ။',
                          });
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? 'ဖျက်သိမ်းနေပါသည်...' : 'အတည်ပြု ဖျက်မည်'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    မဖျက်တော့ပါ
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
