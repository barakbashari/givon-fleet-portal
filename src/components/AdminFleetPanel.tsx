import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CarFront,
  Check,
  Download,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { BUILTIN_VEHICLE_IMAGES } from '../data/initialData';
import { useFleet } from '../context/FleetContext';
import type { PoolGroup, Vehicle, VehicleCategory, VehicleStatus } from '../types';
import { formatNumber } from '../utils/fleetHelpers';
import {
  findBuiltinImageForModel,
  searchVehicleImagesOnline,
  type VehicleImageCandidate,
} from '../utils/wikimediaImageSearch';
import { LicensePlate } from './LicensePlate';

export const AdminFleetPanel: React.FC = () => {
  const {
    vehicles,
    addVehicle,
    updateVehicle,
    updateVehicleStatus,
    deleteVehicle,
    adminPin,
    updateAdminPin,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    pushToast,
  } = useFleet();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);

  const [plateNumber, setPlateNumber] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(2026);
  const [category, setCategory] = useState<VehicleCategory>('משפחתית היברידית');
  const [poolGroup, setPoolGroup] = useState<PoolGroup>('מאגר מחלקתי');
  const [odometer, setOdometer] = useState(0);
  const [fuelType, setFuelType] = useState('היברידי');
  const [seats, setSeats] = useState(5);
  const [status, setStatus] = useState<VehicleStatus>('available');
  const [maintenanceNote, setMaintenanceNote] = useState('');
  const [image, setImage] = useState<string>(BUILTIN_VEHICLE_IMAGES[2].path);
  const [manualImageChoice, setManualImageChoice] = useState(false);

  const [onlineCandidates, setOnlineCandidates] = useState<VehicleImageCandidate[]>([]);
  const [isSearchingImages, setIsSearchingImages] = useState(false);
  const [imageSearchNote, setImageSearchNote] = useState('');

  const [error, setError] = useState('');
  const [newPin, setNewPin] = useState(adminPin);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchSeqRef = useRef(0);

  const runOnlineSearch = async (queryModel: string, queryYear: number, autoSelectFirst: boolean) => {
    const trimmed = queryModel.trim();
    if (trimmed.length < 2) return;
    const seq = ++searchSeqRef.current;
    setIsSearchingImages(true);
    setImageSearchNote('');
    try {
      const results = await searchVehicleImagesOnline(trimmed, queryYear);
      if (seq !== searchSeqRef.current) return;
      setOnlineCandidates(results);
      if (results.length > 0) {
        if (autoSelectFirst) {
          setImage(results[0].thumbUrl);
        }
        setImageSearchNote(`נמצאו ${results.length} תמונות מתאימות מ-Wikimedia Commons`);
      } else {
        setImageSearchNote('לא נמצאו תמונות תואמות ברשת — ניתן לבחור מהמאגר או להזין כתובת URL');
      }
    } catch {
      if (seq !== searchSeqRef.current) return;
      setImageSearchNote('שגיאה בחיפוש תמונות ברשת — ניתן לבחור תמונה מהמאגר המקומי');
    } finally {
      if (seq === searchSeqRef.current) {
        setIsSearchingImages(false);
      }
    }
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const trimmed = model.trim();
    if (trimmed.length < 2) {
      setOnlineCandidates([]);
      setImageSearchNote('');
      return;
    }

    const builtin = findBuiltinImageForModel(trimmed);
    if (builtin) {
      if (!manualImageChoice && !editingVehicleId) {
        setImage(builtin);
      }
      setOnlineCandidates([]);
      setImageSearchNote('זוהתה התאמה לדגם קיים במאגר התמונות המקומי');
      return;
    }

    // New/custom model outside the 7 built-in models -> auto-search Wikimedia Commons
    if (manualImageChoice) return;
    const timer = setTimeout(() => {
      void runOnlineSearch(trimmed, year, true);
    }, 700);
    return () => clearTimeout(timer);
  }, [model, year, isModalOpen, manualImageChoice, editingVehicleId]);

  const openAddModal = () => {
    searchSeqRef.current++;
    setEditingVehicleId(null);
    setPlateNumber('');
    setModel('');
    setYear(2026);
    setCategory('משפחתית היברידית');
    setPoolGroup('מאגר מחלקתי');
    setOdometer(0);
    setFuelType('היברידי');
    setSeats(5);
    setStatus('available');
    setMaintenanceNote('');
    setImage(BUILTIN_VEHICLE_IMAGES[2].path);
    setManualImageChoice(false);
    setOnlineCandidates([]);
    setImageSearchNote('');
    setIsSearchingImages(false);
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    searchSeqRef.current++;
    setEditingVehicleId(v.id);
    setPlateNumber(v.plateNumber);
    setModel(v.model);
    setYear(v.year);
    setCategory(v.category);
    setPoolGroup(v.poolGroup);
    setOdometer(v.odometer);
    setFuelType(v.fuelType);
    setSeats(v.seats);
    setStatus(v.status);
    setMaintenanceNote(v.maintenanceNote ?? '');
    setImage(v.image);
    setManualImageChoice(true);
    setOnlineCandidates([]);
    setImageSearchNote('');
    setIsSearchingImages(false);
    setError('');
    setIsModalOpen(true);
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingVehicleId) {
      const res = updateVehicle(editingVehicleId, {
        plateNumber,
        model,
        year,
        category,
        poolGroup,
        odometer,
        fuelType,
        seats,
        status,
        maintenanceNote,
        image,
      });
      if (!res.ok) {
        setError(res.error || 'שגיאה בעדכון פרטי הרכב');
        return;
      }
      setIsModalOpen(false);
      return;
    }

    const res = addVehicle({
      plateNumber,
      model,
      year,
      category,
      poolGroup,
      odometer,
      fuelType,
      seats,
      image,
    });
    if (!res.ok) {
      setError(res.error || 'שגיאה בהוספת הרכב');
      return;
    }
    setIsModalOpen(false);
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
            הוספה ועריכת רכבים (כולל חיפוש תמונות אוטומטי ברשת לדגמים חדשים), ניהול כשירות וגיבוי נתונים
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={openAddModal}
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
                        <p className="text-[11px] text-slate-500">
                          {v.category} · {v.fuelType}
                        </p>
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
                        onClick={() => openEditModal(v)}
                        data-testid={`edit-vehicle-${v.plateNumber}`}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors cursor-pointer flex items-center gap-1"
                        title="ערוך פרטי רכב"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>ערוך</span>
                      </button>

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
                        data-testid={`delete-vehicle-${v.plateNumber}`}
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

      {/* Add / Edit Vehicle Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative z-10 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="rounded-xl bg-blue-100 p-2 text-blue-600">
                    <CarFront className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {editingVehicleId ? 'עריכת פרטי רכב' : 'הוספת רכב חדש למאגר'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {editingVehicleId
                        ? 'עדכנו כל שדה או החליפו את תמונת הרכב'
                        : 'לדגם שאינו במאגר הקיים תיערך סריקה אוטומטית למציאת תמונה מתאימה ברשת'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveVehicle} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Left/Right Form Columns */}
                  <div className="md:col-span-7 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">מספר רכב *</label>
                        <input
                          type="text"
                          required
                          dir="ltr"
                          value={plateNumber}
                          onChange={(e) => {
                            setPlateNumber(e.target.value);
                            setError('');
                          }}
                          placeholder="123-45-678"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">שנת ייצור *</label>
                        <input
                          type="number"
                          required
                          min={2015}
                          max={2030}
                          value={year}
                          onChange={(e) => {
                            setYear(Number(e.target.value));
                            if (!editingVehicleId) setManualImageChoice(false);
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">דגם הרכב *</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          value={model}
                          onChange={(e) => {
                            setModel(e.target.value);
                            if (!editingVehicleId) setManualImageChoice(false);
                            setError('');
                          }}
                          placeholder="לדוגמה: סקודה אוקטביה 1.5 / טויוטה קורולה"
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setManualImageChoice(false);
                            void runOnlineSearch(model, year, true);
                          }}
                          disabled={model.trim().length < 2 || isSearchingImages}
                          className="shrink-0 flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-blue-600 disabled:bg-slate-300 px-3 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                          title="חפש תמונות של הדגם ברשת"
                        >
                          {isSearchingImages ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">חפש תמונה</span>
                        </button>
                      </div>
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

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">הנעה</label>
                        <input
                          type="text"
                          value={fuelType}
                          onChange={(e) => setFuelType(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">מד מרחק</label>
                        <input
                          type="number"
                          min={0}
                          value={odometer}
                          onChange={(e) => setOdometer(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">מושבים</label>
                        <input
                          type="number"
                          min={2}
                          max={12}
                          value={seats}
                          onChange={(e) => setSeats(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold"
                        />
                      </div>
                    </div>

                    {editingVehicleId && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">סטטוס רכב</label>
                          <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value as VehicleStatus)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                          >
                            <option value="available">פנוי להזמנה</option>
                            <option value="in_use">בנסיעה פעילה</option>
                            <option value="maintenance">בטיפול / השבתה</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">הערת תחזוקה</label>
                          <input
                            type="text"
                            value={maintenanceNote}
                            onChange={(e) => setMaintenanceNote(e.target.value)}
                            disabled={status !== 'maintenance'}
                            placeholder={status === 'maintenance' ? 'סיבת הטיפול...' : '—'}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs disabled:opacity-50"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live 16:10 Image Preview & Picker */}
                  <div className="md:col-span-5 space-y-2.5">
                    <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span className="flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                        תצוגה מקדימה (16:10)
                      </span>
                      {isSearchingImages && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          מחפש תמונה...
                        </span>
                      )}
                    </label>

                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs">
                      <img
                        src={image}
                        alt={model || 'תצוגת רכב'}
                        className="h-full w-full object-cover object-center"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-transparent" />
                      {plateNumber && (
                        <div className="absolute bottom-2.5 right-2.5">
                          <LicensePlate plateNumber={plateNumber} size="sm" />
                        </div>
                      )}
                    </div>

                    {imageSearchNote && (
                      <p className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
                        <Sparkles className="w-3 h-3 text-blue-500 shrink-0" />
                        <span>{imageSearchNote}</span>
                      </p>
                    )}

                    {/* Built-in + Custom URL */}
                    <select
                      value={
                        BUILTIN_VEHICLE_IMAGES.some((b) => b.path === image) ? image : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setManualImageChoice(true);
                          setImage(e.target.value);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <option value="__custom__">תמונה מותאמת / תוצאת חיפוש ברשת</option>
                      {BUILTIN_VEHICLE_IMAGES.map((img) => (
                        <option key={img.path} value={img.path}>
                          מאגר מקומי: {img.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      dir="ltr"
                      value={image}
                      onChange={(e) => {
                        setManualImageChoice(true);
                        setImage(e.target.value);
                      }}
                      placeholder="vehicles/elantra-hybrid.jpg או https://..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-mono"
                    />
                  </div>
                </div>

                {/* Online Candidates Strip */}
                {onlineCandidates.length > 0 && (
                  <div className="rounded-2xl border border-blue-100 bg-blue-50/45 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-800">
                        בחרו תמונה אחידה מתוצאות החיפוש לדגם "{model}":
                      </span>
                      <span className="text-[11px] text-slate-500">Wikimedia Commons</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {onlineCandidates.map((cand) => {
                        const selected = image === cand.thumbUrl;
                        return (
                          <button
                            key={cand.thumbUrl}
                            type="button"
                            onClick={() => {
                              setManualImageChoice(true);
                              setImage(cand.thumbUrl);
                            }}
                            className={`group relative aspect-[16/10] overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                              selected
                                ? 'border-blue-600 ring-2 ring-blue-500/30 scale-[1.03]'
                                : 'border-transparent hover:border-blue-300 opacity-85 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={cand.thumbUrl}
                              alt={cand.title}
                              className="h-full w-full object-cover"
                            />
                            {selected && (
                              <span className="absolute top-1 right-1 rounded-full bg-blue-600 p-0.5 text-white shadow">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-700 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 cursor-pointer"
                  >
                    {editingVehicleId ? 'שמור שינויים' : 'הוסף רכב למאגר'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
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
