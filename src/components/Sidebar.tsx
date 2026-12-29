import React, { useEffect, useRef } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  LayoutDashboard,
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
  onOpenMobile: () => void;
  onCloseMobile: () => void;
}

const LG_BREAKPOINT_PX = 1024;
const SWIPE_ACTIVATE_PX = 10;
const VERTICAL_CANCEL_RATIO = 0.75;
const OPEN_CLOSE_PROGRESS_THRESHOLD = 0.35;
const VELOCITY_THRESHOLD_PX_MS = 0.35;
const MIN_FLICK_DISTANCE_PX = 36;
const DRAWER_TRANSITION_MS = 300;
const IGNORED_TAGS_SELECTOR =
  'input, textarea, select, pre, code, [contenteditable="true"], [role="dialog"], [aria-modal="true"]';

function shouldIgnoreSwipeStart(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (document.querySelector('[role="dialog"][aria-modal="true"]')) return true;
  if (target.closest(IGNORED_TAGS_SELECTOR)) return true;

  let node: Element | null = target;
  while (node && node !== document.body) {
    if (node.scrollWidth > node.clientWidth + 2) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

const MENU_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'ပင်မစာမျက်နှာ', icon: LayoutDashboard },
  { id: 'incoming', label: 'ဆီအဝင်စာရင်း', icon: ArrowDownCircle },
  { id: 'outgoing', label: 'ဆီအထွက်စာရင်း', icon: ArrowUpCircle },
  { id: 'transfer', label: 'ပီပါမှ ပုံးပြောင်းထည့်ခြင်း', icon: ArrowLeftRight },
  { id: 'settings', label: 'သတ်မှတ်ချက်များ', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  depotName,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const closeSnapTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const mobileOpenRef = useRef(mobileOpen);
  mobileOpenRef.current = mobileOpen;
  const onOpenMobileRef = useRef(onOpenMobile);
  onOpenMobileRef.current = onOpenMobile;
  const onCloseMobileRef = useRef(onCloseMobile);
  onCloseMobileRef.current = onCloseMobile;

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  useEffect(() => {
    const clearInlineStyles = (keepVisibilityUntilDone = false) => {
      const wrapper = wrapperRef.current;
      const backdrop = backdropRef.current;
      const drawer = drawerRef.current;
      if (drawer) {
        drawer.style.transition = '';
        drawer.style.transform = '';
      }
      if (backdrop) {
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      }
      if (wrapper && !keepVisibilityUntilDone) {
        wrapper.style.visibility = '';
      }
    };

    const scheduleClearVisibility = () => {
      if (closeSnapTimerRef.current !== null) {
        window.clearTimeout(closeSnapTimerRef.current);
      }
      closeSnapTimerRef.current = window.setTimeout(() => {
        closeSnapTimerRef.current = null;
        if (wrapperRef.current) {
          wrapperRef.current.style.visibility = '';
        }
      }, DRAWER_TRANSITION_MS);
    };

    let mode: 'idle' | 'pending' | 'dragging' | 'cancelled' = 'idle';
    let startedOpen = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastX = 0;
    let drawerWidth = 280;

    const resetGesture = () => {
      mode = 'idle';
    };

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= LG_BREAKPOINT_PX) return;
      if (e.touches.length !== 1) {
        if (mode === 'dragging') finishDrag(false);
        resetGesture();
        return;
      }

      const isOpen = mobileOpenRef.current;
      if (!isOpen && shouldIgnoreSwipeStart(e.target)) {
        mode = 'cancelled';
        return;
      }

      if (closeSnapTimerRef.current !== null) {
        window.clearTimeout(closeSnapTimerRef.current);
        closeSnapTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      const touch = e.touches[0];
      startedOpen = isOpen;
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      startTime = performance.now();
      drawerWidth = drawerRef.current?.offsetWidth || 280;
      mode = 'pending';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (mode === 'idle' || mode === 'cancelled') return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      lastX = touch.clientX;

      if (mode === 'pending') {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < SWIPE_ACTIVATE_PX && absY < SWIPE_ACTIVATE_PX) return;

        // Yield immediately to vertical/diagonal page scrolling
        if (absY >= absX * VERTICAL_CANCEL_RATIO) {
          mode = 'cancelled';
          return;
        }

        // Only open on left->right drag, only close on right->left drag
        if (!startedOpen && dx <= 0) {
          mode = 'cancelled';
          return;
        }
        if (startedOpen && dx >= 0) {
          mode = 'cancelled';
          return;
        }

        mode = 'dragging';
        const wrapper = wrapperRef.current;
        const backdrop = backdropRef.current;
        const drawer = drawerRef.current;
        if (wrapper) wrapper.style.visibility = 'visible';
        if (backdrop) backdrop.style.transition = 'none';
        if (drawer) drawer.style.transition = 'none';
      }

      if (mode === 'dragging') {
        if (e.cancelable) e.preventDefault();
        const rawOffset = startedOpen ? dx : -drawerWidth + dx;
        const clampedOffset = Math.max(-drawerWidth, Math.min(0, rawOffset));
        const progress = (clampedOffset + drawerWidth) / drawerWidth;

        if (drawerRef.current) {
          drawerRef.current.style.transform = `translate3d(${clampedOffset}px, 0, 0)`;
        }
        if (backdropRef.current) {
          backdropRef.current.style.opacity = String(Math.max(0, Math.min(1, progress)));
        }
      }
    };

    const finishDrag = (commitByDecision: boolean) => {
      const dx = lastX - startX;
      const elapsed = Math.max(1, performance.now() - startTime);
      const velocityX = dx / elapsed;

      let shouldOpen = startedOpen;
      if (commitByDecision) {
        const rawOffset = startedOpen ? dx : -drawerWidth + dx;
        const clampedOffset = Math.max(-drawerWidth, Math.min(0, rawOffset));
        const progress = (clampedOffset + drawerWidth) / drawerWidth;

        if (!startedOpen) {
          const isFastFlick =
            velocityX > VELOCITY_THRESHOLD_PX_MS && dx >= MIN_FLICK_DISTANCE_PX;
          shouldOpen = progress >= OPEN_CLOSE_PROGRESS_THRESHOLD || isFastFlick;
        } else {
          const isFastFlick =
            velocityX < -VELOCITY_THRESHOLD_PX_MS && dx <= -MIN_FLICK_DISTANCE_PX;
          shouldOpen = progress > 1 - OPEN_CLOSE_PROGRESS_THRESHOLD && !isFastFlick;
        }
      }

      const drawer = drawerRef.current;
      const backdrop = backdropRef.current;
      if (drawer) drawer.style.transition = '';
      if (backdrop) backdrop.style.transition = '';

      if (shouldOpen !== startedOpen) {
        if (shouldOpen) {
          onOpenMobileRef.current();
        } else {
          onCloseMobileRef.current();
        }
        // Clear inline transform/opacity on the next frame so CSS transitions smoothly
        // from the finger release position to the target open/closed state.
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          clearInlineStyles(false);
        });
      } else {
        // Snap back smoothly to the current state
        if (drawer) void drawer.offsetWidth;
        clearInlineStyles(!shouldOpen);
        if (!shouldOpen) {
          scheduleClearVisibility();
        }
      }
    };

    const onTouchEnd = () => {
      if (mode === 'dragging') {
        finishDrag(true);
      }
      resetGesture();
    };

    const onTouchCancel = () => {
      if (mode === 'dragging') {
        finishDrag(false);
      }
      resetGesture();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      if (closeSnapTimerRef.current !== null) {
        window.clearTimeout(closeSnapTimerRef.current);
        closeSnapTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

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
        ref={wrapperRef}
        className={`no-print fixed inset-0 z-50 flex transition-[visibility] duration-300 lg:hidden ${
          mobileOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          ref={backdropRef}
          className={`fixed inset-0 bg-slate-950/40 transition-opacity duration-300 ease-out ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <aside
          ref={drawerRef}
          className={`relative z-10 h-full w-[280px] max-w-[85vw] touch-pan-y border-r border-slate-200 bg-slate-50 shadow-xl transition-transform duration-300 ease-out will-change-transform ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {navContent}
        </aside>
      </div>
    </>
  );
};
