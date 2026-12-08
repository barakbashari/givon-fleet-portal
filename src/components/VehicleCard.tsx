import React from 'react';
import { motion } from 'framer-motion';
import { Calendar, Fuel, Gauge, Wrench, ArrowUpLeft } from 'lucide-react';
import type { Vehicle } from '../types';
import { formatNumber } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

interface VehicleCardProps {
  vehicle: Vehicle;
  index: number;
  onBook: (vehicle: Vehicle) => void;
}

export const VehicleCard: React.FC<VehicleCardProps> = ({ vehicle, index, onBook }) => {
  const statusBadge = {
    available: {
      label: 'פנוי להזמנה',
      classes: 'bg-emerald-500/95 text-white shadow-emerald-950/20',
      dot: 'bg-emerald-200 animate-pulse',
    },
    in_use: {
      label: 'בנסיעה פעילה',
      classes: 'bg-amber-500/95 text-white shadow-amber-950/20',
      dot: 'bg-amber-100',
    },
    maintenance: {
      label: 'בטיפול / השבתה',
      classes: 'bg-slate-800/90 text-slate-100 shadow-slate-950/25',
      dot: 'bg-rose-400',
    },
  }[vehicle.status];

  const isBookable = vehicle.status !== 'maintenance';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.035, 0.35), ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-xl hover:shadow-slate-900/8"
    >
      {/* Uniform 16:10 Photo Frame */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={vehicle.image}
          alt={`${vehicle.model} ${vehicle.plateNumber}`}
          loading="lazy"
          className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-slate-950/15" />

        {/* Status Pill Top-Right */}
        <div className="absolute top-3 right-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-md backdrop-blur-md ${statusBadge.classes}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} />
            {statusBadge.label}
          </span>
        </div>

        {/* Pool Group Top-Left */}
        <div className="absolute top-3 left-3">
          <span className="inline-flex items-center rounded-full bg-white/90 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm">
            {vehicle.poolGroup}
          </span>
        </div>

        {/* License Plate Bottom-Right */}
        <div className="absolute bottom-3 right-3">
          <LicensePlate plateNumber={vehicle.plateNumber} size="md" />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-blue-600 mb-0.5">{vehicle.category}</p>
            <h3 className="text-base font-extrabold text-slate-900 leading-snug">{vehicle.model}</h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 shrink-0">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            {vehicle.year}
          </span>
        </div>

        {/* Clean Metadata Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50/90 p-2.5 text-xs text-slate-600 border border-slate-100">
          <div className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="truncate font-medium">{formatNumber(vehicle.odometer)} ק"מ</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Fuel className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate font-medium">{vehicle.fuelType}</span>
          </div>
        </div>

        {vehicle.maintenanceNote && vehicle.status === 'maintenance' && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-600 bg-rose-50 rounded-xl px-2.5 py-1.5">
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{vehicle.maintenanceNote}</span>
          </p>
        )}

        {/* Primary CTA */}
        <div className="mt-4 pt-1">
          <motion.button
            type="button"
            disabled={!isBookable}
            whileHover={isBookable ? { scale: 1.015 } : undefined}
            whileTap={isBookable ? { scale: 0.985 } : undefined}
            onClick={() => onBook(vehicle)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-bold transition-all ${
              vehicle.status === 'available'
                ? 'bg-slate-900 text-white hover:bg-blue-600 shadow-sm hover:shadow-md hover:shadow-blue-600/20 cursor-pointer'
                : vehicle.status === 'in_use'
                ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            {vehicle.status === 'available' ? (
              <>
                <span>הזמן רכב זה</span>
                <ArrowUpLeft className="w-4 h-4" />
              </>
            ) : vehicle.status === 'in_use' ? (
              <>
                <span>הזמן לתאריך אחר</span>
                <ArrowUpLeft className="w-4 h-4" />
              </>
            ) : (
              <span>לא זמין (בטיפול)</span>
            )}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
};
