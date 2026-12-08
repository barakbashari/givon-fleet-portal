import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Edit3, Plus, ShieldAlert, Trash2, UserPlus, Check, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { formatHebrewDate, getLicenseStatus } from '../utils/fleetHelpers';

export const AdminUsersPanel: React.FC = () => {
  const { users, addUser, updateUser, deleteUser } = useFleet();
  const [fullName, setFullName] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('2029-01-01');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addUser(fullName, licenseExpiry, department);
    if (!res.ok) {
      setError(res.error || 'שגיאה בהוספת משתמש');
      return;
    }
    setFullName('');
    setDepartment('');
    setLicenseExpiry('2029-01-01');
    setError('');
  };

  const saveEdit = (userId: string) => {
    if (!editDate) return;
    updateUser(userId, { licenseExpiry: editDate });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Add User Card */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="rounded-xl bg-blue-100 p-2 text-blue-600">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">הוספת משתמש רגיל למאגר</h2>
            <p className="text-xs text-slate-500">
              הזינו שם מלא ותאריך תוקף רישיון נהיגה. מערכת ההזמנות תאכוף את תוקף הרישיון אוטומטית.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">שם מלא *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setError('');
              }}
              placeholder="לדוגמה: עמית ישראלי"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">מחלקה / תפקיד</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="לדוגמה: הנדסה / אחזקה"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              תאריך תוקף רישיון נהיגה *
            </label>
            <input
              type="date"
              required
              value={licenseExpiry}
              onChange={(e) => {
                setLicenseExpiry(e.target.value);
                setError('');
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <motion.button
            type="submit"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>הוסף משתמש</span>
          </motion.button>
        </form>

        {error && <p className="mt-2.5 text-xs font-bold text-rose-600">{error}</p>}
      </div>

      {/* Users List */}
      <div className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">משתמשים מורשים ({users.length})</h3>
        </div>

        <div className="divide-y divide-slate-100">
          {users.map((u) => {
            const lic = getLicenseStatus(u.licenseExpiry);
            const badgeStyle =
              lic.status === 'expired'
                ? 'bg-rose-100 text-rose-700 border-rose-200'
                : lic.status === 'expiring_soon'
                ? 'bg-amber-100 text-amber-800 border-amber-200'
                : 'bg-emerald-100 text-emerald-700 border-emerald-200';

            return (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-extrabold text-base ${
                      lic.status === 'expired'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {u.fullName.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{u.fullName}</span>
                      <span className="text-xs text-slate-500">· {u.department || 'כללי'}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-600">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {editingId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-lg border border-blue-300 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(u.id)}
                            className="rounded-lg bg-emerald-600 p-1 text-white cursor-pointer"
                            title="שמור"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg bg-slate-200 p-1 text-slate-700 cursor-pointer"
                            title="ביטול"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span>
                          תוקף רישיון: <strong className="text-slate-900">{formatHebrewDate(u.licenseExpiry)}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${badgeStyle}`}>
                    {lic.status === 'expired' && <ShieldAlert className="w-3.5 h-3.5" />}
                    {lic.label}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(u.id);
                      setEditDate(u.licenseExpiry);
                    }}
                    className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                    title="עדכן תוקף רישיון"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteUser(u.id)}
                    className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                    title="הסר משתמש"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
