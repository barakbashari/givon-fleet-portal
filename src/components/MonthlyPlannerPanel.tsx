import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  CalendarDays,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  MapPin,
  Plus,
  Trash2,
  User as UserIcon,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Booking, PoolGroup, TripReport, UnavailabilityReason, Vehicle, VehicleUnavailability } from '../types';
import { downloadExcelWorkbook } from '../utils/excelExport';
import { formatHebrewDate, getTodayISO } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

type CalendarMode = 'rolling30' | 'month';

const WEEKDAYS_HE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const MONTHS_HE = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];
const UNAVAIL_REASONS: UnavailabilityReason[] = [
  'טיפול תקופתי',
  'טסט / רישוי',
  'תקלה / תיקון',
  'שריון מיוחד',
  'אחר',
];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatFullHebrewDay(iso: string): string {
  const d = parseISODate(iso);
  const weekday = WEEKDAYS_HE[d.getDay()];
  return `יום ${weekday}, ${d.getDate()} ב${MONTHS_HE[d.getMonth()]} ${d.getFullYear()}`;
}

interface DaySummary {
  iso: string;
  approvedFuture: Booking[];
  dispatchedOut: { booking?: Booking; report?: TripReport; vehicle?: Vehicle; userId: string }[];
  pendingRequests: Booking[];
  unavailableItems: {
    id: string;
    vehicle: Vehicle;
    reason: string;
    notes?: string;
    dateRange?: string;
    block?: VehicleUnavailability;
  }[];
  availableCount: number;
}

export const MonthlyPlannerPanel: React.FC = () => {
  const {
    vehicles,
    users,
    bookings,
    tripReports,
    unavailabilities,
    role,
    approveBooking,
    rejectBooking,
    addUnavailability,
    deleteUnavailability,
    pushToast,
  } = useFleet();

  const todayISO = getTodayISO();
  const todayDate = parseISODate(todayISO);

  const [mode, setMode] = useState<CalendarMode>('rolling30');
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  });
  const [selectedDay, setSelectedDay] = useState<string>(todayISO);
  const [groupFilter, setGroupFilter] = useState<'הכל' | PoolGroup>('הכל');
  const [vehicleFilter, setVehicleFilter] = useState<string>('הכל');

  // Block modal state
  const [isBlockOpen, setIsBlockOpen] = useState(false);
  const [blockVehicleId, setBlockVehicleId] = useState(vehicles[0]?.id ?? '');
  const [blockStart, setBlockStart] = useState(todayISO);
  const [blockEnd, setBlockEnd] = useState(todayISO);
  const [blockReason, setBlockReason] = useState<UnavailabilityReason>('טיפול תקופתי');
  const [blockNotes, setBlockNotes] = useState('');
  const [blockError, setBlockError] = useState('');

  const scopedVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (groupFilter !== 'הכל' && v.poolGroup !== groupFilter) return false;
      if (vehicleFilter !== 'הכל' && v.id !== vehicleFilter) return false;
      return true;
    });
  }, [vehicles, groupFilter, vehicleFilter]);

  const scopedVehicleIds = useMemo(
    () => new Set(scopedVehicles.map((v) => v.id)),
    [scopedVehicles]
  );

  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Build visible calendar grid dates
  const calendarDays = useMemo(() => {
    const days: { iso: string; dayNum: number; monthIdx: number; inActiveMonth: boolean }[] = [];

    if (mode === 'rolling30') {
      const start = new Date(todayDate);
      start.setDate(start.getDate() - start.getDay()); // Sunday of current week
      for (let i = 0; i < 35; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({
          iso: toISODate(d),
          dayNum: d.getDate(),
          monthIdx: d.getMonth(),
          inActiveMonth: true,
        });
      }
      return days;
    }

    const firstOfMonth = new Date(monthCursor.year, monthCursor.month, 1);
    const startOffset = firstOfMonth.getDay(); // 0=Sun
    const gridStart = new Date(monthCursor.year, monthCursor.month, 1 - startOffset);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    for (let i = 0; i < totalCells; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      days.push({
        iso: toISODate(d),
        dayNum: d.getDate(),
        monthIdx: d.getMonth(),
        inActiveMonth: d.getMonth() === monthCursor.month,
      });
    }
    return days;
  }, [mode, monthCursor, todayDate]);

  // Compute DaySummary map for every visible day
  const daySummaryMap = useMemo(() => {
    const map = new Map<string, DaySummary>();

    for (const cell of calendarDays) {
      const iso = cell.iso;

      // 1. Pending requests on this day
      const pendingRequests = bookings.filter(
        (b) => b.status === 'pending' && b.date === iso && scopedVehicleIds.has(b.vehicleId)
      );

      // 2. Approved bookings scheduled for future (iso > todayISO)
      const approvedFuture = bookings.filter(
        (b) => b.status === 'approved' && b.date === iso && iso > todayISO && scopedVehicleIds.has(b.vehicleId)
      );

      // 3. Dispatched / Out vehicles (approved on iso <= todayISO OR completed trip reports on iso)
      const dispatchedOut: DaySummary['dispatchedOut'] = [];
      const seenDispatchedBookings = new Set<string>();

      for (const b of bookings) {
        if (b.status === 'approved' && b.date === iso && iso <= todayISO && scopedVehicleIds.has(b.vehicleId)) {
          dispatchedOut.push({
            booking: b,
            vehicle: vehicleMap.get(b.vehicleId),
            userId: b.userId,
          });
          seenDispatchedBookings.add(b.id);
        }
      }

      for (const r of tripReports) {
        if (r.returnDate === iso && scopedVehicleIds.has(r.vehicleId) && !seenDispatchedBookings.has(r.bookingId)) {
          dispatchedOut.push({
            report: r,
            booking: bookings.find((b) => b.id === r.bookingId),
            vehicle: vehicleMap.get(r.vehicleId),
            userId: r.userId,
          });
        }
      }

      // 4. Unavailable vehicles (scheduled blocks + maintenance vehicles on today/future)
      const unavailableItems: DaySummary['unavailableItems'] = [];
      const blockedVehicleIds = new Set<string>();

      for (const block of unavailabilities) {
        if (iso >= block.startDate && iso <= block.endDate && scopedVehicleIds.has(block.vehicleId)) {
          const v = vehicleMap.get(block.vehicleId);
          if (v) {
            unavailableItems.push({
              id: block.id,
              vehicle: v,
              reason: block.reason,
              notes: block.notes,
              dateRange:
                block.startDate === block.endDate
                  ? formatHebrewDate(block.startDate)
                  : `${formatHebrewDate(block.startDate)}–${formatHebrewDate(block.endDate)}`,
              block,
            });
            blockedVehicleIds.add(v.id);
          }
        }
      }

      if (iso >= todayISO) {
        for (const v of scopedVehicles) {
          if (v.status === 'maintenance' && !blockedVehicleIds.has(v.id)) {
            unavailableItems.push({
              id: `maint-${v.id}`,
              vehicle: v,
              reason: 'בטיפול / השבתה',
              notes: v.maintenanceNote,
            });
            blockedVehicleIds.add(v.id);
          }
        }
      }

      const busyVehicleIds = new Set<string>([
        ...blockedVehicleIds,
        ...approvedFuture.map((b) => b.vehicleId),
        ...dispatchedOut.map((d) => d.vehicle?.id).filter((id): id is string => Boolean(id)),
      ]);
      const availableCount = Math.max(0, scopedVehicles.length - busyVehicleIds.size);

      map.set(iso, {
        iso,
        approvedFuture,
        dispatchedOut,
        pendingRequests,
        unavailableItems,
        availableCount,
      });
    }

    return map;
  }, [calendarDays, bookings, tripReports, unavailabilities, scopedVehicles, scopedVehicleIds, todayISO, vehicleMap]);

  const selectedSummary = daySummaryMap.get(selectedDay) ?? {
    iso: selectedDay,
    approvedFuture: [],
    dispatchedOut: [],
    pendingRequests: [],
    unavailableItems: [],
    availableCount: scopedVehicles.length,
  };

  // Summary metrics across visible range
  const rangeMetrics = useMemo(() => {
    let approved = 0;
    let dispatched = 0;
    let pending = 0;
    let unavailable = 0;
    daySummaryMap.forEach((s) => {
      if (s.iso >= todayISO) {
        approved += s.approvedFuture.length;
        pending += s.pendingRequests.length;
        unavailable += s.unavailableItems.length;
      }
      dispatched += s.dispatchedOut.length;
    });
    return { approved, dispatched, pending, unavailable };
  }, [daySummaryMap, todayISO]);

  const monthOptions = useMemo(() => {
    const opts: { year: number; month: number; key: string; label: string }[] = [];
    for (let offset = -6; offset <= 12; offset++) {
      const d = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      opts.push({
        year: y,
        month: m,
        key: `${y}-${m}`,
        label: `${MONTHS_HE[m]} ${y}`,
      });
    }
    return opts;
  }, [todayDate]);

  const calendarMonthTitle = useMemo(() => {
    if (mode === 'month') {
      return `${MONTHS_HE[monthCursor.month]} ${monthCursor.year}`;
    }
    const firstIso = calendarDays[0]?.iso;
    const lastIso = calendarDays[calendarDays.length - 1]?.iso;
    if (!firstIso || !lastIso) {
      return `${MONTHS_HE[todayDate.getMonth()]} ${todayDate.getFullYear()}`;
    }
    const first = parseISODate(firstIso);
    const last = parseISODate(lastIso);
    if (first.getFullYear() === last.getFullYear() && first.getMonth() === last.getMonth()) {
      return `${MONTHS_HE[first.getMonth()]} ${first.getFullYear()}`;
    }
    if (first.getFullYear() === last.getFullYear()) {
      return `${MONTHS_HE[first.getMonth()]} – ${MONTHS_HE[last.getMonth()]} ${last.getFullYear()}`;
    }
    return `${MONTHS_HE[first.getMonth()]} ${first.getFullYear()} – ${MONTHS_HE[last.getMonth()]} ${last.getFullYear()}`;
  }, [mode, monthCursor, calendarDays, todayDate]);

  const shiftMonth = (delta: number) => {
    if (mode === 'rolling30') {
      const d = new Date(todayDate.getFullYear(), todayDate.getMonth() + delta, 1);
      setMode('month');
      setMonthCursor({ year: d.getFullYear(), month: d.getMonth() });
      return;
    }
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const jumpToMonth = (year: number, month: number) => {
    setMode('month');
    setMonthCursor({ year, month });
  };

  const jumpToToday = () => {
    setMonthCursor({ year: todayDate.getFullYear(), month: todayDate.getMonth() });
    setSelectedDay(todayISO);
  };

  const openBlockModalForDay = (iso: string) => {
    setBlockVehicleId(vehicleFilter !== 'הכל' ? vehicleFilter : vehicles[0]?.id ?? '');
    setBlockStart(iso);
    setBlockEnd(iso);
    setBlockReason('טיפול תקופתי');
    setBlockNotes('');
    setBlockError('');
    setIsBlockOpen(true);
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addUnavailability({
      vehicleId: blockVehicleId,
      startDate: blockStart,
      endDate: blockEnd,
      reason: blockReason,
      notes: blockNotes,
    });
    if (!res.ok) {
      setBlockError(res.error || 'שגיאה בשמירת חסימת הרכב');
      return;
    }
    setSelectedDay(blockStart);
    setIsBlockOpen(false);
  };

  const exportCalendarExcel = () => {
    const dailyRows = calendarDays.map((cell) => {
      const s = daySummaryMap.get(cell.iso);
      return [
        formatHebrewDate(cell.iso),
        WEEKDAYS_HE[parseISODate(cell.iso).getDay()],
        s?.approvedFuture.length ?? 0,
        s?.dispatchedOut.length ?? 0,
        s?.pendingRequests.length ?? 0,
        s?.unavailableItems.length ?? 0,
        s?.availableCount ?? scopedVehicles.length,
      ];
    });

    const eventRows: (string | number)[][] = [];
    calendarDays.forEach((cell) => {
      const s = daySummaryMap.get(cell.iso);
      if (!s) return;
      s.approvedFuture.forEach((b) => {
        const v = vehicleMap.get(b.vehicleId);
        const u = userMap.get(b.userId);
        eventRows.push([
          formatHebrewDate(cell.iso),
          'הקצאה שאושרה',
          v?.plateNumber ?? '',
          v?.model ?? '',
          u?.fullName ?? '',
          b.location,
          `${b.startTime}–${b.endTime}`,
        ]);
      });
      s.dispatchedOut.forEach((d) => {
        const u = userMap.get(d.userId);
        eventRows.push([
          formatHebrewDate(cell.iso),
          'רכב שיצא',
          d.vehicle?.plateNumber ?? '',
          d.vehicle?.model ?? '',
          u?.fullName ?? '',
          d.report?.destination ?? d.booking?.location ?? '',
          d.report ? `הוחזר ${d.report.returnTime} (+${d.report.distanceKm} ק"מ)` : 'בנסיעה פעילה',
        ]);
      });
      s.pendingRequests.forEach((b) => {
        const v = vehicleMap.get(b.vehicleId);
        const u = userMap.get(b.userId);
        eventRows.push([
          formatHebrewDate(cell.iso),
          'בקשה חדשה',
          v?.plateNumber ?? '',
          v?.model ?? '',
          u?.fullName ?? '',
          b.location,
          `${b.startTime}–${b.endTime}`,
        ]);
      });
      s.unavailableItems.forEach((item) => {
        eventRows.push([
          formatHebrewDate(cell.iso),
          'לא זמין',
          item.vehicle.plateNumber,
          item.vehicle.model,
          '—',
          item.reason,
          item.notes ?? item.dateRange ?? '',
        ]);
      });
    });

    downloadExcelWorkbook(`givon-monthly-plan-${todayISO}.xlsx`, [
      {
        name: 'תכנון יומי',
        headers: ['תאריך', 'יום', 'הקצאות שאושרו', 'רכבים שיצאו', 'בקשות חדשות', 'לא זמינים', 'רכבים פנויים'],
        rows: dailyRows,
      },
      {
        name: 'פירוט אירועים',
        headers: ['תאריך', 'סוג חיווי', 'מספר רכב', 'דגם', 'נהג', 'מיקום / סיבה', 'שעות / הערות'],
        rows: eventRows,
      },
    ]);
  };

  const rangeTitle =
    mode === 'rolling30'
      ? `תכנון 30+ יום קדימה (${formatHebrewDate(calendarDays[0]?.iso)} – ${formatHebrewDate(
          calendarDays[calendarDays.length - 1]?.iso
        )})`
      : `${MONTHS_HE[monthCursor.month]} ${monthCursor.year}`;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-blue-100 p-2.5 text-blue-600">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">תכנון חודשי ולוח זמינות צי</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                תמונת מצב רציפה חודש קדימה: הקצאות מאושרות, רכבים שיצאו, בקשות חדשות ורכבים חסומים
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {role === 'admin' && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => openBlockModalForDay(selectedDay)}
                className="flex items-center gap-1.5 rounded-2xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer"
              >
                <Ban className="w-4 h-4" />
                <span>חסום רכב לתאריכים</span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={exportCalendarExcel}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>ייצוא תכנון לאקסל (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Mode, Month Nav & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('rolling30')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  mode === 'rolling30' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                30 יום קדימה
              </button>
              <button
                type="button"
                onClick={() => setMode('month')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  mode === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                תצוגה חודשית
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value as 'הכל' | PoolGroup);
                setVehicleFilter('הכל');
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="הכל">כל קבוצות המאגר</option>
              <option value="תחבורה שוטף">תחבורה שוטף</option>
              <option value="מאגר מחלקתי">מאגר מחלקתי</option>
              <option value="שינוע ותפעול">שינוע ותפעול</option>
            </select>

            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 cursor-pointer max-w-[210px]"
            >
              <option value="הכל">כל הרכבים ({vehicles.length})</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} · {v.model}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Legend & Rolling Stats Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200/70 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-bold text-blue-800">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              הקצאות שאושרו ({rangeMetrics.approved})
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              רכבים שיצאו ({rangeMetrics.dispatched})
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-800">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              בקשות חדשות ({rangeMetrics.pending})
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-rose-800">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              לא זמינים / טיפול / חסום
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-500">{rangeTitle}</span>
        </div>
      </div>

      {/* Main Split: Calendar Grid + Selected Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* 7-Column Calendar */}
        <div className="xl:col-span-8 rounded-3xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-sm">
          {/* Prominent Month Header & Always-Visible Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <h3
                data-testid="calendar-month-title"
                className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight"
              >
                {calendarMonthTitle}
              </h3>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 ring-1 ring-blue-600/15">
                {mode === 'rolling30' ? '30+ יום קדימה' : 'חודש מלא'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                aria-label="חודש קודם"
              >
                <ChevronRight className="w-4 h-4" />
                <span className="hidden sm:inline">חודש קודם</span>
              </button>

              <select
                aria-label="בחר חודש"
                value={
                  mode === 'month'
                    ? `${monthCursor.year}-${monthCursor.month}`
                    : `${todayDate.getFullYear()}-${todayDate.getMonth()}`
                }
                onChange={(e) => {
                  const [y, m] = e.target.value.split('-').map(Number);
                  jumpToMonth(y, m);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-900 cursor-pointer"
              >
                {monthOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                aria-label="חודש הבא"
              >
                <span className="hidden sm:inline">חודש הבא</span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-xl bg-slate-900 hover:bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                היום
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2 text-center text-xs font-extrabold text-slate-500">
            {WEEKDAYS_HE.map((wd) => (
              <div key={wd} className="py-1.5">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell) => {
              const s = daySummaryMap.get(cell.iso);
              const isToday = cell.iso === todayISO;
              const isSelected = cell.iso === selectedDay;
              const isPast = cell.iso < todayISO;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  data-testid={`calendar-day-${cell.iso}`}
                  className={`min-h-[92px] sm:min-h-[104px] flex flex-col justify-between rounded-2xl border p-2 text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/55 ring-2 ring-blue-500/25 shadow-sm'
                      : isToday
                      ? 'border-blue-300 bg-blue-50/25 hover:border-blue-400'
                      : cell.inActiveMonth
                      ? 'border-slate-200/80 bg-white hover:border-blue-300 hover:bg-slate-50/70'
                      : 'border-slate-100 bg-slate-50/60 opacity-60 hover:opacity-90'
                  }`}
                >
                  {/* Day Header */}
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-lg px-1 text-xs font-extrabold ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : isSelected
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-800'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {cell.dayNum === 1 || cell.iso === calendarDays[0]?.iso ? (
                      <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 whitespace-nowrap">
                        {MONTHS_HE[cell.monthIdx]}
                      </span>
                    ) : (
                      !isPast &&
                      s && (
                        <span className="hidden sm:inline text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                          {s.availableCount} פנויים
                        </span>
                      )
                    )}
                  </div>

                  {/* 4 Status Indicator Chips */}
                  <div className="mt-1.5 flex flex-col gap-1 w-full">
                    {s && s.approvedFuture.length > 0 && (
                      <span className="inline-flex items-center justify-between rounded-md bg-blue-100 text-blue-800 px-1.5 py-0.5 text-[10px] font-bold">
                        <span className="truncate">מאושר</span>
                        <span>{s.approvedFuture.length}</span>
                      </span>
                    )}
                    {s && s.dispatchedOut.length > 0 && (
                      <span className="inline-flex items-center justify-between rounded-md bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[10px] font-bold">
                        <span className="truncate">יצאו</span>
                        <span>{s.dispatchedOut.length}</span>
                      </span>
                    )}
                    {s && s.pendingRequests.length > 0 && (
                      <span className="inline-flex items-center justify-between rounded-md bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold">
                        <span className="truncate">בקשות</span>
                        <span>{s.pendingRequests.length}</span>
                      </span>
                    )}
                    {s && s.unavailableItems.length > 0 && (
                      <span className="inline-flex items-center justify-between rounded-md bg-rose-100 text-rose-800 px-1.5 py-0.5 text-[10px] font-bold">
                        <span className="truncate">לא זמין</span>
                        <span>{s.unavailableItems.length}</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Inspector */}
        <div className="xl:col-span-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[11px] font-bold text-blue-600">פירוט ליום הנבחר</span>
              <h3 className="text-base font-extrabold text-slate-900">
                {formatFullHebrewDay(selectedDay)}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                זמינות צפויה: <strong className="text-emerald-700">{selectedSummary.availableCount}</strong> מתוך{' '}
                {scopedVehicles.length} רכבים
              </p>
            </div>
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => openBlockModalForDay(selectedDay)}
                className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>חסום רכב</span>
              </button>
            )}
          </div>

          {/* 1. Pending Requests */}
          <div className="space-y-2">
            <h4 className="flex items-center justify-between text-xs font-extrabold text-amber-800">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                בקשות חדשות ממתינות ({selectedSummary.pendingRequests.length})
              </span>
            </h4>
            {selectedSummary.pendingRequests.length === 0 ? (
              <p className="text-xs text-slate-400 pr-3.5">אין בקשות ממתינות ליום זה</p>
            ) : (
              selectedSummary.pendingRequests.map((b) => {
                const v = vehicleMap.get(b.vehicleId);
                const u = userMap.get(b.userId);
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{v?.model}</span>
                      {v && <LicensePlate plateNumber={v.plateNumber} size="sm" />}
                    </div>
                    <div className="text-[11px] text-slate-600 space-y-0.5">
                      <div className="flex items-center gap-1 font-semibold text-slate-800">
                        <UserIcon className="w-3 h-3 text-blue-600" />
                        <span>{u?.fullName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {b.startTime}–{b.endTime}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-rose-500" />
                          {b.location}
                        </span>
                      </div>
                    </div>
                    {role === 'admin' && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const res = approveBooking(b.id);
                            if (!res.ok) {
                              pushToast({ type: 'error', title: 'שגיאה באישור', message: res.error });
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>אשר</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectBooking(b.id, 'נדחה מתוך לוח התכנון החודשי')}
                          className="flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>דחה</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 2. Dispatched / Out */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              רכבים שיצאו / בנסיעה ({selectedSummary.dispatchedOut.length})
            </h4>
            {selectedSummary.dispatchedOut.length === 0 ? (
              <p className="text-xs text-slate-400 pr-3.5">אין יציאות מדווחות ליום זה</p>
            ) : (
              selectedSummary.dispatchedOut.map((item, idx) => {
                const u = userMap.get(item.userId);
                return (
                  <div
                    key={item.report?.id ?? item.booking?.id ?? idx}
                    className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        {item.vehicle?.model ?? 'רכב'}
                      </span>
                      {item.vehicle && <LicensePlate plateNumber={item.vehicle.plateNumber} size="sm" />}
                    </div>
                    <p className="text-[11px] text-slate-700 font-semibold">{u?.fullName}</p>
                    <p className="text-[11px] text-slate-600">
                      יעד: {item.report?.destination ?? item.booking?.location} ·{' '}
                      {item.report
                        ? `הוחזר (${item.report.returnTime}, +${item.report.distanceKm} ק"מ)`
                        : 'יצא לנסיעה פעילה'}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* 3. Approved Future Allocations */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-blue-800">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              הקצאות שאושרו ({selectedSummary.approvedFuture.length})
            </h4>
            {selectedSummary.approvedFuture.length === 0 ? (
              <p className="text-xs text-slate-400 pr-3.5">אין הקצאות מאושרות ליום זה</p>
            ) : (
              selectedSummary.approvedFuture.map((b) => {
                const v = vehicleMap.get(b.vehicleId);
                const u = userMap.get(b.userId);
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{v?.model}</span>
                      {v && <LicensePlate plateNumber={v.plateNumber} size="sm" />}
                    </div>
                    <p className="text-[11px] text-slate-700 font-semibold">{u?.fullName}</p>
                    <p className="text-[11px] text-slate-600">
                      {b.startTime}–{b.endTime} · {b.location}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* 4. Unavailable */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              לא זמינים מסיבות אחרות ({selectedSummary.unavailableItems.length})
            </h4>
            {selectedSummary.unavailableItems.length === 0 ? (
              <p className="text-xs text-slate-400 pr-3.5">אין חסימות או טיפולים ליום זה</p>
            ) : (
              selectedSummary.unavailableItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-rose-200 bg-rose-50/55 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span className="text-xs font-extrabold text-slate-900">{item.vehicle.model}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <LicensePlate plateNumber={item.vehicle.plateNumber} size="sm" />
                      {role === 'admin' && item.block && (
                        <button
                          type="button"
                          onClick={() => deleteUnavailability(item.block!.id)}
                          data-testid={`delete-unavail-${item.block.id}`}
                          className="rounded-lg p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          title="הסר חסימה"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-rose-700">
                    {item.reason}
                    {item.dateRange ? ` (${item.dateRange})` : ''}
                  </p>
                  {item.notes && <p className="text-[11px] text-slate-600">{item.notes}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Block Vehicle Unavailability Modal */}
      <AnimatePresence>
        {isBlockOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBlockOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative z-10 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="rounded-xl bg-rose-100 p-2 text-rose-600">
                    <CarFront className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">חסימת רכב בלוח החודשי</h3>
                    <p className="text-xs text-slate-500">לטיפול, טסט, תקלה או שריון ייעודי</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBlockOpen(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveBlock} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">בחר רכב *</label>
                  <select
                    value={blockVehicleId}
                    onChange={(e) => setBlockVehicleId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plateNumber} · {v.model}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">מתאריך *</label>
                    <input
                      type="date"
                      required
                      value={blockStart}
                      onChange={(e) => {
                        setBlockStart(e.target.value);
                        if (blockEnd < e.target.value) setBlockEnd(e.target.value);
                        setBlockError('');
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">עד תאריך *</label>
                    <input
                      type="date"
                      required
                      min={blockStart}
                      value={blockEnd}
                      onChange={(e) => {
                        setBlockEnd(e.target.value);
                        setBlockError('');
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">סיבת אי-זמינות *</label>
                  <select
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value as UnavailabilityReason)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    {UNAVAIL_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">הערות (אופציונלי)</label>
                  <input
                    type="text"
                    value={blockNotes}
                    onChange={(e) => setBlockNotes(e.target.value)}
                    placeholder="לדוגמה: הכנסה למוסך בבוקר, מכון רישוי"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  />
                </div>

                {blockError && <p className="text-xs font-bold text-rose-600">{blockError}</p>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-2xl bg-rose-600 hover:bg-rose-700 py-2.5 text-sm font-bold text-white cursor-pointer"
                  >
                    שמור חסימת רכב
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsBlockOpen(false)}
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
