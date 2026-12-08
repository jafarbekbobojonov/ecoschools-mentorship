import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  FileText,
  FolderOpen,
  Globe,
  Home,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import type { NotificationItem, UserProfile } from '../../types/domain';
import { ROLE_LABELS, formatUzDate } from '../../utils/uzbek';
import { cn } from '../../lib/utils';
import { Select, Wordmark } from '../ui/primitives';

export type NavSection =
  | 'bosh-sahifa'
  | 'maktablar'
  | 'mening-maktabim'
  | '7-qadam'
  | 'vazifalar'
  | 'ekologik-audit'
  | 'portfolio'
  | 'kalendar'
  | 'resurslar'
  | 'elonlar'
  | 'murojaatlar'
  | 'hisobotlar'
  | 'sozlamalar';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENTOR_NAV: NavItem[] = [
  { id: 'bosh-sahifa', label: 'Bosh sahifa', icon: Home },
  { id: 'maktablar', label: 'Maktablar', icon: Building2 },
  { id: '7-qadam', label: '7 qadam', icon: Layers },
  { id: 'vazifalar', label: 'Vazifalar', icon: CheckSquare },
  { id: 'ekologik-audit', label: 'Ekologik audit', icon: BarChart3 },
  { id: 'kalendar', label: 'Kalendar', icon: Calendar },
  { id: 'resurslar', label: 'Resurslar', icon: FolderOpen },
  { id: 'elonlar', label: 'E’lonlar', icon: Megaphone },
  { id: 'murojaatlar', label: 'Murojaatlar', icon: MessageSquare },
  { id: 'hisobotlar', label: 'Hisobotlar', icon: FileText },
  { id: 'sozlamalar', label: 'Sozlamalar', icon: Settings },
];

const COORDINATOR_NAV: NavItem[] = [
  { id: 'bosh-sahifa', label: 'Bosh sahifa', icon: Home },
  { id: 'mening-maktabim', label: 'Mening maktabim', icon: Building2 },
  { id: '7-qadam', label: '7 qadam', icon: Layers },
  { id: 'ekologik-audit', label: 'Ekologik audit', icon: BarChart3 },
  { id: 'vazifalar', label: 'Vazifalarim', icon: CheckSquare },
  { id: 'portfolio', label: 'Portfolio', icon: Globe },
  { id: 'kalendar', label: 'Kalendar', icon: Calendar },
  { id: 'resurslar', label: 'Resurslar', icon: BookOpen },
  { id: 'elonlar', label: 'E’lonlar', icon: Megaphone },
  { id: 'murojaatlar', label: 'Mentor bilan aloqa', icon: MessageSquare },
  { id: 'sozlamalar', label: 'Sozlamalar', icon: Settings },
];

interface AppShellProps {
  user: UserProfile;
  activeNav: NavSection;
  onNavigate: (nav: NavSection) => void;
  breadcrumbSub?: string | null;
  academicYears: Array<{ id: string; label: string }>;
  selectedYearId: string;
  onSelectYear: (yearId: string) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onResetDemo?: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AppShell({
  user,
  activeNav,
  onNavigate,
  breadcrumbSub,
  academicYears,
  selectedYearId,
  onSelectYear,
  notifications,
  onMarkNotificationRead,
  onResetDemo,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = user.role === 'coordinator' ? COORDINATOR_NAV : MENTOR_NAV;
  const activeNavLabel = navItems.find((i) => i.id === activeNav)?.label || 'Bosh sahifa';

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-[#0F172A]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col bg-white border-r border-[#E2E8F0] transition-all duration-200 shrink-0 sticky top-0 h-screen',
          collapsed ? 'w-[74px]' : 'w-[252px]'
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
          <Wordmark compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Yon menyuni kengaytirish' : 'Yon menyuni yig‘ish'}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" aria-label="Asosiy menyu">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-[#ECFDF5] text-[#14532D] font-semibold'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', active && 'text-[#10B981]')} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0] space-y-2.5">
          {!collapsed ? (
            <>
              <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white border border-[#E2E8F0]">
                <img
                  src="/assets/aistudio/eco-schools_logo_860c4fde.png"
                  alt="Eco-Schools Uzbekistan"
                  className="h-9 w-9 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#14532D] truncate">
                    Eco-Schools Uzbekistan
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate">
                    Navoiy viloyati dasturi
                  </div>
                </div>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs">
                <div className="font-semibold text-[#0F172A] truncate">{user.fullName}</div>
                <div className="text-[#64748B] mt-0.5">{ROLE_LABELS[user.role]}</div>
              </div>
            </>
          ) : (
            <div className="flex justify-center">
              <img
                src="/assets/aistudio/eco-schools_logo_860c4fde.png"
                alt="Eco-Schools Uzbekistan"
                className="h-8 w-8 object-contain"
              />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#E2E8F0] flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
              <Wordmark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Menyuni yopish"
                className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
                      active
                        ? 'bg-[#ECFDF5] text-[#14532D] font-semibold'
                        : 'text-[#64748B] hover:bg-slate-50'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Yo‘l ko‘rsatkich" className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('bosh-sahifa')}
                className="hidden sm:inline text-[#64748B] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                GreenNavoiy
              </button>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#0F172A] truncate">{activeNavLabel}</span>
              {breadcrumbSub && (
                <>
                  <span className="text-slate-300 hidden sm:inline">/</span>
                  <span className="text-[#64748B] truncate hidden sm:inline">{breadcrumbSub}</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">

            <Select
              aria-label="O‘quv yilini tanlash"
              value={selectedYearId}
              onChange={(e) => onSelectYear(e.target.value)}
              className="h-9 text-xs hidden sm:block"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                </option>
              ))}
            </Select>

            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Bildirishnomalar markazi"
                className="relative h-9 w-9 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E2E8F0] rounded-2xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Bildirishnomalar ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead('all')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Barchasini o‘qilgan qilish
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-[#E2E8F0]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B]">
                        Yangi bildirishnomalar yo‘q.
                      </div>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => onMarkNotificationRead(n.id)}
                          className={cn(
                            'w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer',
                            !n.isRead && 'bg-[#ECFDF5]/40'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0F172A]">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-[#64748B] shrink-0">
                              {formatUzDate(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Foydalanuvchi profili"
                className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <div className="h-6 w-6 rounded-lg bg-[#14532D] text-white text-xs font-bold flex items-center justify-center">
                  {user.fullName.slice(0, 1).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-[#0F172A] hidden md:inline max-w-[140px] truncate">
                  {user.fullName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-lg z-40 p-2">
                  <div className="px-3 py-2 border-b border-[#E2E8F0] mb-1">
                    <div className="text-xs font-semibold text-[#0F172A] truncate">
                      {user.fullName}
                    </div>
                    <div className="text-[11px] text-[#64748B]">{user.email}</div>
                    <div className="text-[11px] font-medium text-[#14532D] mt-0.5">
                      {ROLE_LABELS[user.role]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('sozlamalar');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#0F172A] hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#64748B]" />
                    Sozlamalar
                  </button>
                  {user.isDemo && onResetDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetDemo();
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#0F172A] hover:bg-slate-50 rounded-xl cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#64748B]" />
                      Boshlang‘ich holatga qaytarish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Tizimdan chiqish
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
