import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Calendar, Clock, MapPin, ShieldAlert, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Vehicle } from '../types';
import { formatHebrewDate, getLicenseStatus, getTodayISO } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

interface BookingModalProps {
  vehicle: Vehicle | null;
  onClose: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({ vehicle, onClose }) => {
  const { currentUser, createBooking, setActiveTab } = useFleet();
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('16:30');
  const [location, setLocation] = useState('');
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (vehicle) {
      setDate(getTodayISO());
      setStartTime('08:30');
      setEndTime('16:30');
      setLocation('');
      setPurpose('');
      setError('');
    }
  }, [vehicle]);

  const lic = currentUser ? getLicenseStatus(currentUser.licenseExpiry) : null;
  const isExpired = lic?.status === 'expired';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;
    if (!location.trim()) {
      setError('יש להזין מיקום / יעד הנסיעה');
      return;
    }
    const res = createBooking({
      vehicleId: vehicle.id,
      date,
      startTime,
      endTime,
      location,
      purpose,
    });
    if (!res.ok) {
      setError(res.error || 'אירעה שגיאה בשליחת הבקשה');
      return;
    }
    onClose();
    setActiveTab('requests');
  };

  return (
    <AnimatePresence>
      {vehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[92vh] overflow-y-auto"
          >
            {/* Header with Vehicle Image */}
            <div className="relative h-40 w-full overflow-hidden bg-slate-900">
              <img
                src={vehicle.image}
                alt={vehicle.model}
                className="h-full w-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3.5 left-3.5 rounded-xl bg-white/15 backdrop-blur-md p-2 text-white hover:bg-white/25 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3.5 right-4 left-4 flex items-end justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-blue-300">{vehicle.category}</span>
                  <h2 className="text-xl font-extrabold text-white leading-tight">{vehicle.model}</h2>
                </div>
                <LicensePlate plateNumber={vehicle.plateNumber} size="md" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Driver / License Status Banner */}
              {currentUser && lic && (
                <div
                  className={`rounded-2xl p-3.5 text-xs flex items-start gap-2.5 border ${
                    isExpired
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : lic.status === 'expiring_soon'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {isExpired ? (
                    <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                  ) : lic.status === 'expiring_soon' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  ) : (
                    <Calendar className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold">
                      מזמין הרכב: {currentUser.fullName} ({currentUser.department || 'כללי'})
                    </p>
                    <p className="mt-0.5">
                      תוקף רישיון נהיגה: <span className="font-bold">{formatHebrewDate(currentUser.licenseExpiry)}</span>{' '}
                      ({lic.label})
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">תאריך נסיעה</label>
                  <input
                    type="date"
                    required
                    value={date}
                    min={getTodayISO()}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">שעת יציאה</label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value);
                        setError('');
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-2 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">שעת חזרה משוערת</label>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => {
                        setEndTime(e.target.value);
                        setError('');
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-2 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">מקום / יעד הנסיעה *</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      setError('');
                    }}
                    placeholder="לדוגמה: מתחם רמת השרון / אזור תעשייה חיפה"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">מטרת הנסיעה (אופציונלי)</label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="לדוגמה: פגישת עבודה, שינוע ציוד, בדיקת אתר"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700"
                >
                  {error}
                </motion.div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={isExpired}
                  className={`flex-1 rounded-2xl py-3 text-sm font-bold text-white transition-all shadow-md ${
                    isExpired
                      ? 'bg-slate-300 cursor-not-allowed shadow-none'
                      : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/25 cursor-pointer'
                  }`}
                >
                  {isExpired ? 'הזמנה חסומה — רישיון פג תוקף' : 'שלח בקשה לאישור מנהל'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  ביטול
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
