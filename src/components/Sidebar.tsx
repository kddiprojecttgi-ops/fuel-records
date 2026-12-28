import React, { useEffect } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
  X,
} from 'lucide-react';
import type { PageId } from '../types/inventory.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  depotName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MENU_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'ပင်မစာမျက်နှာ', icon: LayoutDashboard },
  { id: 'incoming', label: 'ဆီအဝင်စာရင်း', icon: ArrowDownCircle },
  { id: 'outgoing', label: 'ဆီအထွက်စာရင်း', icon: ArrowUpCircle },
  { id: 'transfer', label: 'ပီပါမှ ပုံးပြောင်းထည့်ခြင်း', icon: ArrowLeftRight },
  { id: 'balance', label: 'လက်ကျန်စာရင်း', icon: Package },
  { id: 'history', label: 'စာရင်းမှတ်တမ်း', icon: ClipboardList },
  { id: 'reports', label: 'အစီရင်ခံစာ', icon: BarChart3 },
  { id: 'settings', label: 'သတ်မှတ်ချက်များ', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  depotName,
  mobileOpen,
  onCloseMobile,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleSelect = (id: PageId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5">
            <img
              src="/pwa-192x192.png"
              alt="ဆီပုံးစာရင်း"
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-md object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">ဆီပုံးစာရင်းစနစ်</div>
            <div className="truncate text-xs text-slate-500">{depotName}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="မီနူးပိတ်ရန်"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-label="ပင်မမီနူး">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex min-h-[46px] w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
              <span className="leading-snug">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-slate-200 px-4 py-4">
        <PWAInstallButton />
        <div className="px-1 text-xs text-slate-600">
          <div>ပီပါ ၁ လုံး = ပုံး ၇ ပုံး</div>
          <div className="mt-1 text-slate-500">ဓာတ်ဆီ · ဒီဇယ် သီးခြားစာရင်း</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-[270px] shrink-0 border-r border-slate-200 bg-slate-50 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile / Tablet Slide Drawer */}
      <div
        className={`no-print fixed inset-0 z-50 flex transition-[visibility] duration-300 lg:hidden ${
          mobileOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className={`fixed inset-0 bg-slate-950/40 transition-opacity duration-300 ease-out ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <aside
          className={`relative z-10 h-full w-[280px] max-w-[85vw] border-r border-slate-200 bg-slate-50 shadow-xl transition-transform duration-300 ease-out will-change-transform ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {navContent}
        </aside>
      </div>
    </>
  );
};
