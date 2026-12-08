import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Booking } from '../types';
import { formatHebrewDate } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

interface RequestsPanelProps {
  onOpenReturnModal: (booking: Booking) => void;
}

export const RequestsPanel: React.FC<RequestsPanelProps> = ({ onOpenReturnModal }) => {
  const { role, currentUser, bookings, vehicles, users, approveBooking, rejectBooking, cancelBooking, pushToast } =
    useFleet();
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'history'>('all');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const scopedBookings = useMemo(() => {
    const base =
      role === 'admin'
        ? bookings
        : currentUser
        ? bookings.filter((b) => b.userId === currentUser.id)
        : [];

    if (filterStatus === 'pending') return base.filter((b) => b.status === 'pending');
    if (filterStatus === 'approved') return base.filter((b) => b.status === 'approved');
    if (filterStatus === 'history')
      return base.filter((b) => b.status === 'completed' || b.status === 'rejected' || b.status === 'cancelled');
    return base;
  }, [bookings, role, currentUser, filterStatus]);

  const statusMeta: Record<Booking['status'], { label: string; badge: string }> = {
    pending: { label: 'ממתינה לאישור', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
    approved: { label: 'פעילה — אצל הנהג', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
    completed: { label: 'הושלמה והוחזרה', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    rejected: { label: 'נדחתה', badge: 'bg-rose-100 text-rose-700 border-rose-200' },
    cancelled: { label: 'בוטלה', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
  };

  const handleApprove = (bookingId: string) => {
    const res = approveBooking(bookingId);
    if (!res.ok) {
      pushToast({ type: 'error', title: 'לא ניתן לאשר את ההזמנה', message: res.error });
    }
  };

  const confirmReject = (bookingId: string) => {
    rejectBooking(bookingId, rejectReason);
    setRejectingId(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {role === 'admin' ? 'ניהול בקשות והקצאות רכב' : 'הנסיעות וההזמנות שלי'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {role === 'admin'
              ? 'אישור או דחייה של בקשות משתמשים, מעקב רכבים פעילים ודיווחי החזרה'
              : 'עקבו אחר סטטוס הבקשות שלכם ודווחו החזרת רכב עם סיום הנסיעה'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100 p-1">
          {[
            { id: 'all', label: 'הכל' },
            { id: 'pending', label: 'ממתינות' },
            { id: 'approved', label: 'פעילות' },
            { id: 'history', label: 'היסטוריה' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id as typeof filterStatus)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                filterStatus === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {scopedBookings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/75 p-12 text-center">
          <p className="text-base font-bold text-slate-700">אין בקשות או נסיעות להצגה בקטגוריה זו</p>
          <p className="text-sm text-slate-500 mt-1">
            ניתן להזמין רכב חדש ישירות מתוך לשונית "מאגר הרכבים".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence mode="popLayout">
            {scopedBookings.map((booking) => {
              const vehicle = vehicles.find((v) => v.id === booking.vehicleId);
              const driver = users.find((u) => u.id === booking.userId);
              const meta = statusMeta[booking.status];
              const canReturn =
                booking.status === 'approved' &&
                (role === 'admin' || (currentUser && booking.userId === currentUser.id));

              return (
                <motion.div
                  key={booking.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      {vehicle && (
                        <img
                          src={vehicle.image}
                          alt={vehicle.model}
                          className="h-24 w-36 shrink-0 rounded-2xl object-cover border border-slate-200"
                        />
                      )}

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                          <h3 className="text-base font-extrabold text-slate-900">
                            {vehicle ? vehicle.model : 'רכב שהוסר'}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="flex items-center gap-1 font-semibold text-slate-800">
                            <UserIcon className="w-3.5 h-3.5 text-blue-600" />
                            {driver ? driver.fullName : 'משתמש'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {formatHebrewDate(booking.date)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {booking.startTime} – {booking.endTime}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-500" />
                            {booking.location}
                          </span>
                        </div>

                        {booking.purpose && (
                          <p className="text-xs text-slate-500">מטרה: {booking.purpose}</p>
                        )}
                        {booking.rejectionReason && booking.status === 'rejected' && (
                          <p className="text-xs font-semibold text-rose-600">
                            סיבת דחייה: {booking.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canReturn && (
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onOpenReturnModal(booking)}
                          className="flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>דווח החזרת רכב</span>
                        </motion.button>
                      )}

                      {booking.status === 'pending' && role === 'admin' && (
                        <>
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => handleApprove(booking.id)}
                            className="flex items-center gap-1.5 rounded-2xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>אשר הקצאה</span>
                          </motion.button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(booking.id);
                              setRejectReason('');
                            }}
                            className="flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2.5 text-xs font-bold text-rose-700 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>דחה</span>
                          </button>
                        </>
                      )}

                      {booking.status === 'pending' && role === 'user' && (
                        <button
                          type="button"
                          onClick={() => cancelBooking(booking.id)}
                          className="rounded-2xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          בטל בקשה
                        </button>
                      )}

                      {booking.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                          <ShieldCheck className="w-4 h-4" />
                          דווח ביומן
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Rejection Reason Prompt */}
                  {rejectingId === booking.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="סיבת דחייה (אופציונלי, לדוגמה: הרכב הוקצה למשימה דחופה)"
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-rose-400 focus:bg-white focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => confirmReject(booking.id)}
                          className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          אשר דחייה
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          ביטול
                        </button>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
