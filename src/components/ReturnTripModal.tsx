import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, CheckCircle2, Clock, Gauge, MapPin, Route, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Booking } from '../types';
import { formatNumber, getNowTimeHHmm, getTodayISO } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

interface ReturnTripModalProps {
  booking: Booking | null;
  onClose: () => void;
}

export const ReturnTripModal: React.FC<ReturnTripModalProps> = ({ booking, onClose }) => {
  const { vehicles, submitTripReturn } = useFleet();
  const vehicle = booking ? vehicles.find((v) => v.id === booking.vehicleId) : undefined;

  const [destination, setDestination] = useState('');
  const [endOdometer, setEndOdometer] = useState<number>(0);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [returnDate, setReturnDate] = useState(getTodayISO());
  const [returnTime, setReturnTime] = useState(getNowTimeHHmm());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (booking && vehicle) {
      setDestination(booking.location);
      setEndOdometer(vehicle.odometer + 35);
      setDistanceKm(35);
      setReturnDate(getTodayISO());
      setReturnTime(getNowTimeHHmm());
      setNotes('');
      setError('');
    }
  }, [booking, vehicle]);

  const handleOdometerChange = (val: number) => {
    setEndOdometer(val);
    if (vehicle && !Number.isNaN(val)) {
      setDistanceKm(Math.max(0, val - vehicle.odometer));
    }
    setError('');
  };

  const handleDistanceChange = (val: number) => {
    const clean = Math.max(0, val);
    setDistanceKm(clean);
    if (vehicle && !Number.isNaN(clean)) {
      setEndOdometer(vehicle.odometer + clean);
    }
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    if (!destination.trim()) {
      setError('יש לציין את יעד הנסיעה');
      return;
    }
    const res = submitTripReturn({
      bookingId: booking.id,
      destination,
      endOdometer,
      distanceKm,
      returnDate,
      returnTime,
      notes,
    });
    if (!res.ok) {
      setError(res.error || 'אירעה שגיאה בדיווח ההחזרה');
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {booking && vehicle && (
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
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-l from-slate-900 to-blue-950 px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-extrabold">דיווח סיום נסיעה והחזרת רכב</h2>
                <p className="text-xs text-blue-200">
                  {vehicle.model} · מד מרחק התחלתי: {formatNumber(vehicle.odometer)} ק"מ
                </p>
              </div>
              <div className="flex items-center gap-2">
                <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl p-1.5 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">יעד הנסיעה בפועל *</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => {
                      setDestination(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    ק"מ נוכחי במונה הרכב *
                  </label>
                  <div className="relative">
                    <Gauge className="w-4 h-4 text-blue-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="number"
                      required
                      min={vehicle.odometer}
                      value={endOdometer}
                      onChange={(e) => handleOdometerChange(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    מרחק נסיעה (ק"מ) *
                  </label>
                  <div className="relative">
                    <Route className="w-4 h-4 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="number"
                      required
                      min={0}
                      value={distanceKm}
                      onChange={(e) => handleDistanceChange(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">תאריך החזרה *</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      required
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-2 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">שעת החזרה *</label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="time"
                      required
                      value={returnTime}
                      onChange={(e) => setReturnTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-2 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  הערות תקינות / תדלוק / חניה (אופציונלי)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="לדוגמה: הרכב חונה בחניון המזרחי, מיכל דלק מלא"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/25 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>אשר החזרה למאגר</span>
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
