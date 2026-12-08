import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { PoolGroup, Vehicle, VehicleCategory } from '../types';
import { VehicleCard } from './VehicleCard';

interface FleetGridProps {
  onSelectVehicleForBooking: (vehicle: Vehicle) => void;
}

const CATEGORIES: ('הכל' | VehicleCategory)[] = [
  'הכל',
  'עירוני קומפקטי',
  'סופר-מיני היברידי',
  'משפחתית היברידית',
  'סטיישן',
  'מסחרי קל',
  'טנדר 4×4',
];

const POOL_GROUPS: ('הכל' | PoolGroup)[] = ['הכל', 'תחבורה שוטף', 'מאגר מחלקתי', 'שינוע ותפעול'];

export const FleetGrid: React.FC<FleetGridProps> = ({ onSelectVehicleForBooking }) => {
  const { vehicles } = useFleet();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'הכל' | VehicleCategory>('הכל');
  const [selectedGroup, setSelectedGroup] = useState<'הכל' | PoolGroup>('הכל');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (onlyAvailable && v.status !== 'available') return false;
      if (selectedCategory !== 'הכל' && v.category !== selectedCategory) return false;
      if (selectedGroup !== 'הכל' && v.poolGroup !== selectedGroup) return false;
      if (q) {
        const hay = `${v.model} ${v.plateNumber} ${v.plateNumber.replace(/-/g, '')} ${v.year} ${v.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, search, selectedCategory, selectedGroup, onlyAvailable]);

  const hasFilters =
    search !== '' || selectedCategory !== 'הכל' || selectedGroup !== 'הכל' || onlyAvailable;

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-4 sm:p-5 shadow-sm backdrop-blur-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש לפי מס' רכב, דגם או שנה..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 pr-10 pl-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Group Select */}
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>קבוצה:</span>
              <select
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value as 'הכל' | PoolGroup)}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {POOL_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            {/* Available Only Toggle */}
            <button
              type="button"
              onClick={() => setOnlyAvailable((prev) => !prev)}
              className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                onlyAvailable
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  onlyAvailable ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              />
              <span>הצג פנויים בלבד</span>
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('הכל');
                  setSelectedGroup('הכל');
                  setOnlyAvailable(false);
                }}
                className="rounded-2xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                נקה סינון
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/75 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm font-semibold text-slate-600">
          מציג <span className="font-extrabold text-slate-900">{filtered.length}</span> מתוך{' '}
          {vehicles.length} רכבי מאגר
        </p>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-12 text-center"
        >
          <p className="text-base font-bold text-slate-700">לא נמצאו רכבים התואמים לחיפוש</p>
          <p className="mt-1 text-sm text-slate-500">נסו לשנות את הסינון או לאפס את שדה החיפוש.</p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          <AnimatePresence mode="popLayout">
            {filtered.map((vehicle, idx) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                index={idx}
                onBook={onSelectVehicleForBooking}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
