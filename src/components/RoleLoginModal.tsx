import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, KeyRound, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { formatHebrewDate, getLicenseStatus } from '../utils/fleetHelpers';

interface RoleLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoleLoginModal: React.FC<RoleLoginModalProps> = ({ isOpen, onClose }) => {
  const { users, role, currentUser, switchToUser, switchToAdmin } = useFleet();
  const [selectedTab, setSelectedTab] = useState<'user' | 'admin'>(role);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = switchToAdmin(pin);
    if (!ok) {
      setPinError('קוד מנהל שגוי (קוד ברירת המחדל להדגמה: 1234)');
      return;
    }
    setPin('');
    setPinError('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">החלפת תפקיד / משתמש</h2>
                <p className="text-xs text-slate-500">בחרו נהג רשום או עברו למצב מנהל הפורטל</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              {/* Role Toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTab('user');
                    setPinError('');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all cursor-pointer ${
                    selectedTab === 'user'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserIcon className="w-4 h-4" />
                  <span>משתמש רגיל</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTab('admin');
                    setPinError('');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all cursor-pointer ${
                    selectedTab === 'admin'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>מנהל פורטל</span>
                </button>
              </div>

              {selectedTab === 'user' ? (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
                  {users.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                      אין משתמשים רשומים. מנהל הפורטל יכול להוסיף משתמשים חדשים בלשונית "משתמשים".
                    </div>
                  ) : (
                    users.map((u) => {
                      const lic = getLicenseStatus(u.licenseExpiry);
                      const isSelected = role === 'user' && currentUser?.id === u.id;
                      const badgeColor =
                        lic.status === 'expired'
                          ? 'bg-rose-100 text-rose-700'
                          : lic.status === 'expiring_soon'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700';

                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            switchToUser(u.id);
                            onClose();
                          }}
                          className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-right transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20'
                              : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-700">
                              {u.fullName.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 text-sm">{u.fullName}</span>
                                {isSelected && <Check className="w-4 h-4 text-blue-600" />}
                              </div>
                              <p className="text-xs text-slate-500">
                                {u.department || 'כללי'} · רישיון עד {formatHebrewDate(u.licenseExpiry)}
                              </p>
                            </div>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${badgeColor}`}>
                            {lic.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-4 text-xs text-blue-900 leading-relaxed">
                    <p className="font-bold mb-1">גישת מנהל הפורטל</p>
                    <p>
                      מאפשרת הוספה והסרה של רכבים, אישור או דחיית בקשות הקצאה, והוספת משתמשים חדשים.
                      <br />
                      <span className="font-semibold">קוד PIN להדגמה: 1234</span> (ניתן לשינוי בניהול צי).
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      הזן קוד מנהל (PIN)
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        dir="ltr"
                        value={pin}
                        onChange={(e) => {
                          setPin(e.target.value);
                          setPinError('');
                        }}
                        placeholder="••••"
                        autoFocus
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    {pinError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{pinError}</p>}
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-slate-900 hover:bg-blue-700 py-3 text-sm font-bold text-white shadow-md transition-colors cursor-pointer"
                  >
                    היכנס כמנהל הפורטל
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
