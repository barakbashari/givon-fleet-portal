import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CarFront,
  Download,
  KeyRound,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { BUILTIN_VEHICLE_IMAGES } from '../data/initialData';
import { useFleet } from '../context/FleetContext';
import type { PoolGroup, VehicleCategory } from '../types';
import { formatNumber } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

export const AdminFleetPanel: React.FC = () => {
  const {
    vehicles,
    addVehicle,
    updateVehicleStatus,
    deleteVehicle,
    adminPin,
    updateAdminPin,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    pushToast,
  } = useFleet();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [plateNumber, setPlateNumber] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(2026);
  const [category, setCategory] = useState<VehicleCategory>('משפחתית היברידית');
  const [poolGroup, setPoolGroup] = useState<PoolGroup>('מאגר מחלקתי');
  const [odometer, setOdometer] = useState(0);
  const [fuelType, setFuelType] = useState('היברידי');
  const [image, setImage] = useState<string>(BUILTIN_VEHICLE_IMAGES[2].path);
  const [error, setError] = useState('');
  const [newPin, setNewPin] = useState(adminPin);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addVehicle({
      plateNumber,
      model,
      year,
      category,
      poolGroup,
      odometer,
      fuelType,
      seats: 5,
      image,
    });
    if (!res.ok) {
      setError(res.error || 'שגיאה בהוספת הרכב');
      return;
    }
    setPlateNumber('');
    setModel('');
    setOdometer(0);
    setError('');
    setIsAddOpen(false);
  };

  const handleDownloadJson = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `givon-fleet-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    if (!res.ok) {
      pushToast({ type: 'error', title: 'שגיאה בייבוא גיבוי', message: res.error });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">ניהול צי הרכבים והגדרות מערכת</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            הוספת רכבים חדשים למאגר, העברה לטיפול/השבתה, הסרת רכבים וגיבוי נתונים
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 rounded-2xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>הוסף רכב חדש</span>
          </motion.button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ייצוא גיבוי</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>שחזור גיבוי</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={resetDemoData}
            className="flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2.5 text-xs font-bold text-rose-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>איפוס ברירת מחדל</span>
          </button>
        </div>
      </div>

      {/* Admin PIN Settings */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">קוד כניסה למנהל הפורטל (PIN)</h3>
            <p className="text-xs text-slate-500">מינימום 4 תווים — נדרש בעת מעבר ממצב משתמש למנהל</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            dir="ltr"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-sm font-bold"
          />
          <button
            type="button"
            onClick={() => updateAdminPin(newPin)}
            className="rounded-xl bg-slate-900 hover:bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            שמור PIN
          </button>
        </div>
      </div>

      {/* Vehicles Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3.5">רכב</th>
                <th className="px-4 py-3.5">מספר רישוי</th>
                <th className="px-4 py-3.5">שנה</th>
                <th className="px-4 py-3.5">קבוצה</th>
                <th className="px-4 py-3.5">מד מרחק</th>
                <th className="px-4 py-3.5">סטטוס</th>
                <th className="px-4 py-3.5">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={v.image}
                        alt={v.model}
                        className="h-11 w-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <p className="font-bold text-slate-900 text-xs">{v.model}</p>
                        <p className="text-[11px] text-slate-500">{v.category}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <LicensePlate plateNumber={v.plateNumber} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-slate-700">{v.year}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{v.poolGroup}</td>
                  <td className="px-4 py-3 text-xs font-mono font-semibold text-slate-800">
                    {formatNumber(v.odometer)} ק"מ
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        v.status === 'available'
                          ? 'bg-emerald-100 text-emerald-700'
                          : v.status === 'in_use'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {v.status === 'available'
                        ? 'פנוי'
                        : v.status === 'in_use'
                        ? 'בנסיעה'
                        : 'בטיפול'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateVehicleStatus(
                            v.id,
                            v.status === 'maintenance' ? 'available' : 'maintenance',
                            'הועבר לטיפול על ידי המנהל'
                          )
                        }
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                          v.status === 'maintenance'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-amber-50 hover:text-amber-700'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>{v.status === 'maintenance' ? 'החזר לכשירות' : 'העבר לטיפול'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteVehicle(v.id)}
                        className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                        title="הסר רכב מהמאגר"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Vehicle Modal */}
      <AnimatePresence>
        {isAddOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative z-10 w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CarFront className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-extrabold text-slate-900">הוספת רכב חדש למאגר</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddVehicle} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">מספר רכב *</label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      placeholder="123-45-678"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">שנת ייצור *</label>
                    <input
                      type="number"
                      required
                      min={2018}
                      max={2030}
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">דגם הרכב *</label>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="לדוגמה: טויוטה קורולה היברידי"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">קטגוריה</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="עירוני קומפקטי">עירוני קומפקטי</option>
                      <option value="סופר-מיני היברידי">סופר-מיני היברידי</option>
                      <option value="משפחתית היברידית">משפחתית היברידית</option>
                      <option value="סטיישן">סטיישן</option>
                      <option value="מסחרי קל">מסחרי קל</option>
                      <option value="טנדר 4×4">טנדר 4×4</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">קבוצת מאגר</label>
                    <select
                      value={poolGroup}
                      onChange={(e) => setPoolGroup(e.target.value as PoolGroup)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="מאגר מחלקתי">מאגר מחלקתי</option>
                      <option value="תחבורה שוטף">תחבורה שוטף</option>
                      <option value="שינוע ותפעול">שינוע ותפעול</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">סוג הנעה</label>
                    <input
                      type="text"
                      value={fuelType}
                      onChange={(e) => setFuelType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">מד מרחק נוכחי (ק"מ)</label>
                    <input
                      type="number"
                      min={0}
                      value={odometer}
                      onChange={(e) => setOdometer(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    תמונת דגם (בחירה מהמאגר או כתובת URL)
                  </label>
                  <select
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm mb-2"
                  >
                    {BUILTIN_VEHICLE_IMAGES.map((img) => (
                      <option key={img.path} value={img.path}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    dir="ltr"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="vehicles/elantra-hybrid.jpg או https://..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono"
                  />
                </div>

                {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-700 py-2.5 text-sm font-bold text-white cursor-pointer"
                  >
                    הוסף רכב למאגר
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    ביטול
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
