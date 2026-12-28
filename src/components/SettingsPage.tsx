import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppSettings, InventoryState, Transaction } from '../types/inventory.ts';
import { BARREL_TO_CAN } from '../utils/inventoryEngine.ts';

interface SettingsPageProps {
  state: InventoryState;
  onUpdateSettings: (settings: AppSettings) => void;
  onImportTransactions: (txs: Transaction[]) => { ok: boolean; error?: string };
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  state,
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
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const pNum = Math.max(0, Math.floor(Number(petrolThreshold) || 0));
    const dNum = Math.max(0, Math.floor(Number(dieselThreshold) || 0));
    onUpdateSettings({
      depotName: depotName.trim() || 'ပင်မဆီဂိုဒေါင်',
      lowStockAlertCans: {
        petrol: pNum,
        diesel: dNum,
      },
    });
    setFeedback({ type: 'success', message: 'သတ်မှတ်ချက်များကို သိမ်းဆည်းပြီးပါပြီ။' });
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
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        transactions?: Transaction[];
        settings?: AppSettings;
      };
      if (!Array.isArray(parsed.transactions)) {
        setFeedback({ type: 'error', message: 'ဖိုင်ပုံစံ မမှန်ကန်ပါ။' });
        return;
      }
      const res = onImportTransactions(parsed.transactions);
      if (res.ok) {
        if (parsed.settings?.depotName) {
          onUpdateSettings(parsed.settings);
          setDepotName(parsed.settings.depotName);
        }
        setFeedback({
          type: 'success',
          message: `အရန်ဖိုင်မှ စာရင်း ${parsed.transactions.length} ခုကို ပြန်လည်တင်သွင်းပြီးပါပြီ။`,
        });
      } else {
        setFeedback({ type: 'error', message: res.error || 'တင်သွင်းမှု မအောင်မြင်ပါ။' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'JSON ဖိုင် ဖတ်ရှုရာတွင် အမှားဖြစ်ပေါ်နေပါသည်။' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* General Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7"
        >
          <h2 className="text-lg font-bold text-slate-900">လုပ်ငန်းနှင့် သတိပေးချက် သတ်မှတ်ချက်များ</h2>
          <p className="mt-1 text-xs text-slate-500">
            အစီရင်ခံစာ ခေါင်းစဉ်နှင့် လက်ကျန်နည်းကြောင်း သတိပေးမည့် ပမာဏကို ပြင်ဆင်နိုင်ပါသည်
          </p>

          <div className="mt-5 space-y-5">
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
              className="flex min-h-[46px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Save className="h-4 w-4" />
              <span>သတ်မှတ်ချက်များ သိမ်းဆည်းမည်</span>
            </button>
          </div>
        </form>

        {/* System Calculation Rules */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <h3 className="text-base font-bold text-slate-900">စနစ်တွက်ချက်မှု စည်းမျဉ်းများ</h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-700">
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
      </div>

      {/* Backup & Data Tools */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-bold text-slate-900">
            စာရင်းအချက်အလက် အရန်သိမ်းဆည်းခြင်းနှင့် စီမံခန့်ခွဲခြင်း
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          စာရင်းမှတ်တမ်း {state.transactions.length} ခုကို ဘရောက်ဆာတွင် သိမ်းဆည်းထားပါသည် (Refresh ပြုလုပ်သော်လည်း မပျောက်ပါ)
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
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
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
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
            onClick={() => {
              onLoadSampleData();
              setFeedback({ type: 'success', message: 'နမူနာစာရင်းများ ထည့်သွင်းပြီးပါပြီ။' });
            }}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
          >
            <span>နမူနာစာရင်း ထည့်သွင်းရန်</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>စာရင်းအားလုံး ဖျက်သိမ်းရန်</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <span className="text-xs font-semibold text-red-900">အားလုံးဖျက်မည်မှာ သေချာပါသလား။</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                  setFeedback({ type: 'success', message: 'စာရင်းအားလုံးကို ရှင်းလင်းပြီးပါပြီ။' });
                }}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                အတည်ပြု ဖျက်မည်
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                မဖျက်တော့ပါ
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
