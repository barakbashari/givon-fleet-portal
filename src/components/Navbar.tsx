import React from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CalendarDays,
  CarFront,
  ClipboardCheck,
  FileSpreadsheet,
  Settings2,
  ShieldCheck,
  User as UserIcon,
  Users,
  ArrowLeftRight,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { ActiveTab } from '../types';
import { getLicenseStatus } from '../utils/fleetHelpers';

interface NavbarProps {
  onOpenRoleModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenRoleModal }) => {
  const { role, currentUser, activeTab, setActiveTab, bookings } = useFleet();

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const userActiveOrPending = currentUser
    ? bookings.filter(
        (b) => b.userId === currentUser.id && (b.status === 'approved' || b.status === 'pending')
      ).length
    : 0;

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    adminOnly?: boolean;
  }[] = [
    { id: 'fleet', label: 'מאגר רכבים', icon: <CarFront className="w-4 h-4" /> },
    {
      id: 'requests',
      label: role === 'admin' ? 'הקצאות' : 'הנסיעות שלי',
      icon: <ClipboardCheck className="w-4 h-4" />,
      badge: role === 'admin' ? pendingCount : userActiveOrPending,
    },
    { id: 'planner', label: 'תכנון חודשי', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'triplog', label: 'יומן נסיעות', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'reports', label: 'דוחות', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'users', label: 'משתמשים', icon: <Users className="w-4 h-4" />, adminOnly: true },
    { id: 'admin_fleet', label: 'ניהול צי', icon: <Settings2 className="w-4 h-4" />, adminOnly: true },
  ];

  const visibleItems = navItems.filter((item) => !item.adminOnly || role === 'admin');
  const licStatus = currentUser ? getLicenseStatus(currentUser.licenseExpiry) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto max-w-[1400px] px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <motion.div
              whileHover={{ rotate: -4, scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-blue-900 to-blue-600 text-white shadow-md shadow-blue-900/20"
            >
              <CarFront className="w-5 h-5" />
            </motion.div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  צי רכב גבעון
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-600/15">
                  מאגר תפעולי
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden xl:block">
                פורטל הזמנות, הקצאות ודיווחי נסיעה
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1 ring-1 ring-slate-200/70">
            {visibleItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 lg:px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-slate-200/80"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.icon}
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                          role === 'admin' && item.id === 'requests'
                            ? 'bg-amber-500 text-white'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Role / User Switcher Pill */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onOpenRoleModal}
            data-testid="role-switcher-btn"
            className={`flex items-center gap-2.5 rounded-2xl border px-3 py-1.5 text-right transition-all cursor-pointer shadow-xs ${
              role === 'admin'
                ? 'border-blue-300 bg-gradient-to-l from-slate-900 to-blue-950 text-white shadow-blue-950/15'
                : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40'
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                role === 'admin'
                  ? 'bg-blue-500/25 text-blue-300'
                  : licStatus?.status === 'expired'
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {role === 'admin' ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold truncate max-w-[110px] sm:max-w-[140px]">
                  {role === 'admin' ? 'מנהל הפורטל' : currentUser?.fullName || 'בחר משתמש'}
                </span>
                {role === 'user' && licStatus?.status === 'expired' && (
                  <span className="h-2 w-2 rounded-full bg-rose-500" title="רישיון פג תוקף" />
                )}
              </div>
              <span
                className={`block whitespace-nowrap text-[10px] ${
                  role === 'admin' ? 'text-blue-200/80' : 'text-slate-500'
                }`}
              >
                {role === 'admin' ? 'הרשאות מנהל' : 'משתמש · החלף'}
              </span>
            </div>
            <ArrowLeftRight
              className={`w-3.5 h-3.5 mr-0.5 ${role === 'admin' ? 'text-blue-300' : 'text-slate-400'}`}
            />
          </motion.button>
        </div>

        {/* Mobile Navigation */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-2.5 pt-0.5 no-scrollbar">
          {visibleItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
