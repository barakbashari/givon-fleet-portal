import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  CarFront,
  Download,
  FileSpreadsheet,
  Gauge,
  Layers,
  MapPin,
  Printer,
  Route,
  Users,
  X,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { PoolGroup, TripReport, User, Vehicle, VehicleCategory } from '../types';
import { downloadCsv } from '../utils/csvExport';
import { downloadExcelWorkbook } from '../utils/excelExport';
import { formatHebrewDate, formatNumber, getLicenseStatus, getTodayISO } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

type ReportSubTab = 'vehicles' | 'drivers' | 'departments' | 'matrix';
type DatePreset = 'all' | '7d' | '30d' | 'month';

type DrilldownTarget =
  | { kind: 'vehicle'; vehicle: Vehicle }
  | { kind: 'driver'; user: User }
  | { kind: 'department'; department: string };

const CATEGORIES: VehicleCategory[] = [
  'עירוני קומפקטי',
  'סופר-מיני היברידי',
  'משפחתית היברידית',
  'סטיישן',
  'מסחרי קל',
  'טנדר 4×4',
];

const POOL_GROUPS: PoolGroup[] = ['תחבורה שוטף', 'מאגר מחלקתי', 'שינוע ותפעול'];

function shiftISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export const ReportsPanel: React.FC = () => {
  const { vehicles, users, bookings, tripReports } = useFleet();

  const [subTab, setSubTab] = useState<ReportSubTab>('vehicles');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [groupFilter, setGroupFilter] = useState<'הכל' | PoolGroup>('הכל');
  const [deptFilter, setDeptFilter] = useState<string>('הכל');
  const [drilldown, setDrilldown] = useState<DrilldownTarget | null>(null);

  const departments = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => set.add(u.department || 'כללי'));
    return ['הכל', ...Array.from(set)];
  }, [users]);

  const applyPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const today = getTodayISO();
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === '7d') {
      setFromDate(shiftISO(-7));
      setToDate(today);
    } else if (preset === '30d') {
      setFromDate(shiftISO(-30));
      setToDate(today);
    } else {
      setFromDate(`${today.slice(0, 7)}-01`);
      setToDate(today);
    }
  };

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const filteredReports = useMemo(() => {
    return tripReports.filter((r) => {
      if (fromDate && r.returnDate < fromDate) return false;
      if (toDate && r.returnDate > toDate) return false;
      const v = vehicleMap.get(r.vehicleId);
      const u = userMap.get(r.userId);
      if (groupFilter !== 'הכל' && v?.poolGroup !== groupFilter) return false;
      if (deptFilter !== 'הכל' && (u?.department || 'כללי') !== deptFilter) return false;
      return true;
    });
  }, [tripReports, fromDate, toDate, groupFilter, deptFilter, vehicleMap, userMap]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (fromDate && b.date < fromDate) return false;
      if (toDate && b.date > toDate) return false;
      const v = vehicleMap.get(b.vehicleId);
      const u = userMap.get(b.userId);
      if (groupFilter !== 'הכל' && v?.poolGroup !== groupFilter) return false;
      if (deptFilter !== 'הכל' && (u?.department || 'כללי') !== deptFilter) return false;
      return true;
    });
  }, [bookings, fromDate, toDate, groupFilter, deptFilter, vehicleMap, userMap]);

  // Executive KPIs
  const totalTrips = filteredReports.length;
  const totalKm = filteredReports.reduce((sum, r) => sum + r.distanceKm, 0);
  const avgKm = totalTrips > 0 ? Math.round(totalKm / totalTrips) : 0;
  const scopedVehicles = useMemo(
    () => (groupFilter === 'הכל' ? vehicles : vehicles.filter((v) => v.poolGroup === groupFilter)),
    [vehicles, groupFilter]
  );
  const activeVehiclesUsed = new Set(filteredReports.map((r) => r.vehicleId)).size;
  const fleetUtilizationPct =
    scopedVehicles.length > 0 ? Math.round((activeVehiclesUsed / scopedVehicles.length) * 100) : 0;

  // 1. Per-Vehicle Stats
  const vehicleStats = useMemo(() => {
    return scopedVehicles
      .map((v) => {
        const vReports = filteredReports.filter((r) => r.vehicleId === v.id);
        const vBookings = filteredBookings.filter((b) => b.vehicleId === v.id);
        const km = vReports.reduce((s, r) => s + r.distanceKm, 0);
        const trips = vReports.length;
        const sortedDates = vReports.map((r) => r.returnDate).sort().reverse();
        return {
          vehicle: v,
          bookingsCount: vBookings.length,
          tripsCount: trips,
          totalKm: km,
          avgKm: trips > 0 ? Math.round(km / trips) : 0,
          lastReturnDate: sortedDates[0] ?? '',
          reports: vReports,
        };
      })
      .sort((a, b) => b.totalKm - a.totalKm || b.tripsCount - a.tripsCount);
  }, [scopedVehicles, filteredReports, filteredBookings]);

  // 2. Per-Driver Stats
  const driverStats = useMemo(() => {
    const scopedUsers =
      deptFilter === 'הכל' ? users : users.filter((u) => (u.department || 'כללי') === deptFilter);
    return scopedUsers
      .map((u) => {
        const uReports = filteredReports.filter((r) => r.userId === u.id);
        const uBookings = filteredBookings.filter((b) => b.userId === u.id);
        const km = uReports.reduce((s, r) => s + r.distanceKm, 0);
        const trips = uReports.length;
        const activeOrPending = uBookings.filter(
          (b) => b.status === 'approved' || b.status === 'pending'
        ).length;
        const rejected = uBookings.filter((b) => b.status === 'rejected').length;

        // Primary vehicle
        const vCounts = new Map<string, number>();
        uReports.forEach((r) => vCounts.set(r.vehicleId, (vCounts.get(r.vehicleId) ?? 0) + 1));
        let topVehicleId = '';
        let topCount = 0;
        vCounts.forEach((c, vid) => {
          if (c > topCount) {
            topCount = c;
            topVehicleId = vid;
          }
        });
        const topVehicle = topVehicleId ? vehicleMap.get(topVehicleId) : undefined;
        const sortedDates = uReports.map((r) => r.returnDate).sort().reverse();

        return {
          user: u,
          dept: u.department || 'כללי',
          lic: getLicenseStatus(u.licenseExpiry),
          tripsCount: trips,
          activeOrPending,
          rejected,
          totalKm: km,
          avgKm: trips > 0 ? Math.round(km / trips) : 0,
          primaryVehicleLabel: topVehicle ? `${topVehicle.model} (${topVehicle.plateNumber})` : '—',
          lastTripDate: sortedDates[0] ?? '',
          reports: uReports,
        };
      })
      .sort((a, b) => b.totalKm - a.totalKm || b.tripsCount - a.tripsCount);
  }, [users, deptFilter, filteredReports, filteredBookings, vehicleMap]);

  // 3. Per-Department Stats
  const departmentStats = useMemo(() => {
    const deptNames = Array.from(new Set(users.map((u) => u.department || 'כללי'))).filter(
      (d) => deptFilter === 'הכל' || d === deptFilter
    );
    return deptNames
      .map((dept) => {
        const deptUsers = users.filter((u) => (u.department || 'כללי') === dept);
        const expiredDrivers = deptUsers.filter(
          (u) => getLicenseStatus(u.licenseExpiry).status === 'expired'
        ).length;
        const dReports = filteredReports.filter(
          (r) => (userMap.get(r.userId)?.department || 'כללי') === dept
        );
        const km = dReports.reduce((s, r) => s + r.distanceKm, 0);
        const trips = dReports.length;

        const destCount = new Map<string, number>();
        dReports.forEach((r) =>
          destCount.set(r.destination, (destCount.get(r.destination) ?? 0) + 1)
        );
        let topDest = '—';
        let topDestC = 0;
        destCount.forEach((c, dest) => {
          if (c > topDestC) {
            topDestC = c;
            topDest = dest;
          }
        });

        return {
          department: dept,
          driversCount: deptUsers.length,
          expiredDrivers,
          tripsCount: trips,
          totalKm: km,
          avgKm: trips > 0 ? Math.round(km / trips) : 0,
          sharePct: totalKm > 0 ? Math.round((km / totalKm) * 100) : 0,
          topDestination: topDest,
          reports: dReports,
        };
      })
      .sort((a, b) => b.totalKm - a.totalKm || b.tripsCount - a.tripsCount);
  }, [users, deptFilter, filteredReports, userMap, totalKm]);

  const poolGroupStats = useMemo(() => {
    return POOL_GROUPS.map((pg) => {
      const pgVehicles = vehicles.filter((v) => v.poolGroup === pg);
      const pgReports = filteredReports.filter((r) => vehicleMap.get(r.vehicleId)?.poolGroup === pg);
      const km = pgReports.reduce((s, r) => s + r.distanceKm, 0);
      return {
        poolGroup: pg,
        vehiclesCount: pgVehicles.length,
        tripsCount: pgReports.length,
        totalKm: km,
        sharePct: totalKm > 0 ? Math.round((km / totalKm) * 100) : 0,
      };
    });
  }, [vehicles, filteredReports, vehicleMap, totalKm]);

  // 4. Cross-Sectional Matrix (Department x Vehicle Category)
  const matrixRows = useMemo(() => {
    return departmentStats.map((d) => {
      const cells = CATEGORIES.map((cat) => {
        const matching = d.reports.filter((r) => vehicleMap.get(r.vehicleId)?.category === cat);
        return {
          category: cat,
          trips: matching.length,
          km: matching.reduce((s, r) => s + r.distanceKm, 0),
        };
      });
      return {
        department: d.department,
        totalTrips: d.tripsCount,
        totalKm: d.totalKm,
        cells,
      };
    });
  }, [departmentStats, vehicleMap]);

  // Export Helpers
  const exportVehiclesCsv = () => {
    downloadCsv(
      `givon-vehicles-report-${getTodayISO()}.csv`,
      [
        'מספר רכב',
        'דגם',
        'שנה',
        'קטגוריה',
        'קבוצת מאגר',
        'הזמנות',
        'נסיעות שהושלמו',
        'סה"כ ק"מ בתקופה',
        'ממוצע ק"מ לנסיעה',
        'מד מרחק נוכחי',
        'החזרה אחרונה',
      ],
      vehicleStats.map((s) => [
        s.vehicle.plateNumber,
        s.vehicle.model,
        String(s.vehicle.year),
        s.vehicle.category,
        s.vehicle.poolGroup,
        String(s.bookingsCount),
        String(s.tripsCount),
        String(s.totalKm),
        String(s.avgKm),
        String(s.vehicle.odometer),
        s.lastReturnDate ? formatHebrewDate(s.lastReturnDate) : '—',
      ])
    );
  };

  const exportDriversCsv = () => {
    downloadCsv(
      `givon-drivers-report-${getTodayISO()}.csv`,
      [
        'שם מלא',
        'מחלקה',
        'תוקף רישיון',
        'סטטוס רישיון',
        'נסיעות שהושלמו',
        'בקשות פעילות/ממתינות',
        'בקשות שנדחו',
        'סה"כ ק"מ',
        'ממוצע ק"מ לנסיעה',
        'רכב עיקרי',
        'נסיעה אחרונה',
      ],
      driverStats.map((s) => [
        s.user.fullName,
        s.dept,
        formatHebrewDate(s.user.licenseExpiry),
        s.lic.label,
        String(s.tripsCount),
        String(s.activeOrPending),
        String(s.rejected),
        String(s.totalKm),
        String(s.avgKm),
        s.primaryVehicleLabel,
        s.lastTripDate ? formatHebrewDate(s.lastTripDate) : '—',
      ])
    );
  };

  const exportDepartmentsCsv = () => {
    downloadCsv(
      `givon-departments-report-${getTodayISO()}.csv`,
      [
        'מחלקה',
        'נהגים רשומים',
        'רישיון פג תוקף',
        'נסיעות שהושלמו',
        'סה"כ ק"מ',
        'ממוצע ק"מ לנסיעה',
        'אחוז מהצי (%)',
        'יעד מרכזי',
      ],
      departmentStats.map((d) => [
        d.department,
        String(d.driversCount),
        String(d.expiredDrivers),
        String(d.tripsCount),
        String(d.totalKm),
        String(d.avgKm),
        `${d.sharePct}%`,
        d.topDestination,
      ])
    );
  };

  const exportCrossMatrixCsv = () => {
    downloadCsv(
      `givon-cross-report-${getTodayISO()}.csv`,
      [
        'תאריך החזרה',
        'שעת החזרה',
        'נהג',
        'מחלקה',
        'מספר רכב',
        'דגם רכב',
        'קטגוריה',
        'קבוצת מאגר',
        'יעד',
        'מד התחלה',
        'מד סיום',
        'מרחק (ק"מ)',
        'הערות',
      ],
      filteredReports.map((r) => {
        const v = vehicleMap.get(r.vehicleId);
        const u = userMap.get(r.userId);
        return [
          formatHebrewDate(r.returnDate),
          r.returnTime,
          u?.fullName ?? 'לא ידוע',
          u?.department ?? 'כללי',
          v?.plateNumber ?? '',
          v?.model ?? '',
          v?.category ?? '',
          v?.poolGroup ?? '',
          r.destination,
          String(r.startOdometer),
          String(r.endOdometer),
          String(r.distanceKm),
          r.notes ?? '',
        ];
      })
    );
  };

  const exportSingleDrilldownCsv = (target: DrilldownTarget, reports: TripReport[]) => {
    const label =
      target.kind === 'vehicle'
        ? target.vehicle.plateNumber
        : target.kind === 'driver'
        ? target.user.fullName
        : target.department;

    downloadCsv(
      `givon-detail-${label}-${getTodayISO()}.csv`,
      ['תאריך', 'שעה', 'נהג', 'מחלקה', 'רכב', 'מספר רכב', 'יעד', 'ק"מ התחלה', 'ק"מ החזרה', 'מרחק (ק"מ)', 'הערות'],
      reports.map((r) => {
        const v = vehicleMap.get(r.vehicleId);
        const u = userMap.get(r.userId);
        return [
          formatHebrewDate(r.returnDate),
          r.returnTime,
          u?.fullName ?? 'לא ידוע',
          u?.department ?? 'כללי',
          v?.model ?? '',
          v?.plateNumber ?? '',
          r.destination,
          String(r.startOdometer),
          String(r.endOdometer),
          String(r.distanceKm),
          r.notes ?? '',
        ];
      })
    );
  };

  const vehiclesHeaders = [
    'מספר רכב',
    'דגם',
    'שנה',
    'קטגוריה',
    'קבוצת מאגר',
    'הזמנות',
    'נסיעות שהושלמו',
    'סה"כ ק"מ בתקופה',
    'ממוצע ק"מ לנסיעה',
    'מד מרחק נוכחי',
    'החזרה אחרונה',
  ];
  const vehiclesRows = () =>
    vehicleStats.map((s) => [
      s.vehicle.plateNumber,
      s.vehicle.model,
      s.vehicle.year,
      s.vehicle.category,
      s.vehicle.poolGroup,
      s.bookingsCount,
      s.tripsCount,
      s.totalKm,
      s.avgKm,
      s.vehicle.odometer,
      s.lastReturnDate ? formatHebrewDate(s.lastReturnDate) : '—',
    ]);

  const driversHeaders = [
    'שם מלא',
    'מחלקה',
    'תוקף רישיון',
    'סטטוס רישיון',
    'נסיעות שהושלמו',
    'בקשות פעילות/ממתינות',
    'בקשות שנדחו',
    'סה"כ ק"מ',
    'ממוצע ק"מ לנסיעה',
    'רכב עיקרי',
    'נסיעה אחרונה',
  ];
  const driversRows = () =>
    driverStats.map((s) => [
      s.user.fullName,
      s.dept,
      formatHebrewDate(s.user.licenseExpiry),
      s.lic.label,
      s.tripsCount,
      s.activeOrPending,
      s.rejected,
      s.totalKm,
      s.avgKm,
      s.primaryVehicleLabel,
      s.lastTripDate ? formatHebrewDate(s.lastTripDate) : '—',
    ]);

  const departmentsHeaders = [
    'מחלקה',
    'נהגים רשומים',
    'רישיון פג תוקף',
    'נסיעות שהושלמו',
    'סה"כ ק"מ',
    'ממוצע ק"מ לנסיעה',
    'אחוז מהצי (%)',
    'יעד מרכזי',
  ];
  const departmentsRows = () =>
    departmentStats.map((d) => [
      d.department,
      d.driversCount,
      d.expiredDrivers,
      d.tripsCount,
      d.totalKm,
      d.avgKm,
      `${d.sharePct}%`,
      d.topDestination,
    ]);

  const exportVehiclesExcel = () => {
    downloadExcelWorkbook(`givon-vehicles-report-${getTodayISO()}.xlsx`, [
      { name: 'דוח רכבים', headers: vehiclesHeaders, rows: vehiclesRows() },
    ]);
  };

  const exportDriversExcel = () => {
    downloadExcelWorkbook(`givon-drivers-report-${getTodayISO()}.xlsx`, [
      { name: 'דוח נהגים', headers: driversHeaders, rows: driversRows() },
    ]);
  };

  const exportDepartmentsExcel = () => {
    downloadExcelWorkbook(`givon-departments-report-${getTodayISO()}.xlsx`, [
      { name: 'דוח מחלקות', headers: departmentsHeaders, rows: departmentsRows() },
      {
        name: 'קבוצות מאגר',
        headers: ['קבוצת מאגר', 'מספר רכבים', 'נסיעות', 'סה"כ ק"מ', 'אחוז מהצי'],
        rows: poolGroupStats.map((pg) => [
          pg.poolGroup,
          pg.vehiclesCount,
          pg.tripsCount,
          pg.totalKm,
          `${pg.sharePct}%`,
        ]),
      },
    ]);
  };

  const exportFullWorkbookExcel = () => {
    downloadExcelWorkbook(`givon-fleet-analytics-${getTodayISO()}.xlsx`, [
      {
        name: 'סיכום כללי',
        headers: ['מדד', 'ערך'],
        rows: [
          ['סה"כ נסיעות מדווחות', totalTrips],
          ['סה"כ ק"מ מצטבר', totalKm],
          ['ממוצע ק"מ לנסיעה', avgKm],
          ['רכבים פעילים בתקופה', `${activeVehiclesUsed}/${scopedVehicles.length} (${fleetUtilizationPct}%)`],
          ['טווח תאריכים', fromDate || toDate ? `${fromDate || 'התחלה'} עד ${toDate || 'היום'}` : 'כל התקופה'],
          ['קבוצת מאגר מסוננת', groupFilter],
          ['מחלקה מסוננת', deptFilter],
        ],
      },
      { name: 'לפי רכב', headers: vehiclesHeaders, rows: vehiclesRows() },
      { name: 'לפי נהג', headers: driversHeaders, rows: driversRows() },
      { name: 'לפי מחלקה', headers: departmentsHeaders, rows: departmentsRows() },
      {
        name: 'מטריצה רוחבית',
        headers: ['מחלקה', ...CATEGORIES, 'סה"כ ק"מ', 'סה"כ נסיעות'],
        rows: matrixRows.map((row) => [
          row.department,
          ...row.cells.map((c) => (c.trips > 0 ? `${c.km} ק"מ (${c.trips})` : '0')),
          row.totalKm,
          row.totalTrips,
        ]),
      },
      {
        name: 'פירוט נסיעות',
        headers: [
          'תאריך החזרה',
          'שעת החזרה',
          'נהג',
          'מחלקה',
          'מספר רכב',
          'דגם רכב',
          'קטגוריה',
          'קבוצת מאגר',
          'יעד',
          'מד התחלה',
          'מד סיום',
          'מרחק (ק"מ)',
          'הערות',
        ],
        rows: filteredReports.map((r) => {
          const v = vehicleMap.get(r.vehicleId);
          const u = userMap.get(r.userId);
          return [
            formatHebrewDate(r.returnDate),
            r.returnTime,
            u?.fullName ?? 'לא ידוע',
            u?.department ?? 'כללי',
            v?.plateNumber ?? '',
            v?.model ?? '',
            v?.category ?? '',
            v?.poolGroup ?? '',
            r.destination,
            r.startOdometer,
            r.endOdometer,
            r.distanceKm,
            r.notes ?? '',
          ];
        }),
      },
    ]);
  };

  const exportSingleDrilldownExcel = (target: DrilldownTarget, reports: TripReport[]) => {
    const label =
      target.kind === 'vehicle'
        ? target.vehicle.plateNumber
        : target.kind === 'driver'
        ? target.user.fullName
        : target.department;

    downloadExcelWorkbook(`givon-detail-${label}-${getTodayISO()}.xlsx`, [
      {
        name: label,
        headers: ['תאריך', 'שעה', 'נהג', 'מחלקה', 'רכב', 'מספר רכב', 'יעד', 'ק"מ התחלה', 'ק"מ החזרה', 'מרחק (ק"מ)', 'הערות'],
        rows: reports.map((r) => {
          const v = vehicleMap.get(r.vehicleId);
          const u = userMap.get(r.userId);
          return [
            formatHebrewDate(r.returnDate),
            r.returnTime,
            u?.fullName ?? 'לא ידוע',
            u?.department ?? 'כללי',
            v?.model ?? '',
            v?.plateNumber ?? '',
            r.destination,
            r.startOdometer,
            r.endOdometer,
            r.distanceKm,
            r.notes ?? '',
          ];
        }),
      },
    ]);
  };

  const maxVehicleKm = Math.max(...vehicleStats.map((v) => v.totalKm), 1);
  const maxDriverKm = Math.max(...driverStats.map((d) => d.totalKm), 1);

  const drilldownReports = useMemo(() => {
    if (!drilldown) return [];
    if (drilldown.kind === 'vehicle') {
      return filteredReports.filter((r) => r.vehicleId === drilldown.vehicle.id);
    }
    if (drilldown.kind === 'driver') {
      return filteredReports.filter((r) => r.userId === drilldown.user.id);
    }
    return filteredReports.filter(
      (r) => (userMap.get(r.userId)?.department || 'כללי') === drilldown.department
    );
  }, [drilldown, filteredReports, userMap]);

  return (
    <div className="space-y-6">
      {/* Header & Global Filters */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-blue-100 p-2.5 text-blue-600">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                מרכז דוחות ואנליטיקה רוחבית
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                חתכים מפורטים לפי רכב, נהג, מחלקה וקבוצת מאגר — עם ייצוא מלא לאקסל (.xlsx), CSV והדפסה ל-PDF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={exportFullWorkbookExcel}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>ייצוא לאקסל (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={exportCrossMatrixCsv}
              className="flex items-center gap-1.5 rounded-2xl bg-slate-900 hover:bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>הדפסה / PDF</span>
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 no-print">
          <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
            {[
              { id: 'all', label: 'כל התקופה' },
              { id: '7d', label: '7 ימים' },
              { id: '30d', label: '30 ימים' },
              { id: 'month', label: 'החודש' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id as DatePreset)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  datePreset === p.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">מ:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setDatePreset('all');
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
            />
            <span className="font-bold text-slate-600">עד:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setDatePreset('all');
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as 'הכל' | PoolGroup)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <option value="הכל">כל קבוצות המאגר</option>
            {POOL_GROUPS.map((pg) => (
              <option key={pg} value={pg}>
                {pg}
              </option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === 'הכל' ? 'כל המחלקות' : `מחלקה: ${d}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>סה"כ נסיעות מדווחות</span>
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{formatNumber(totalTrips)}</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>סה"כ ק"מ מצטבר</span>
            <Route className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {formatNumber(totalKm)} <span className="text-xs font-semibold text-slate-500">ק"מ</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ממוצע ק"מ לנסיעה</span>
            <Gauge className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {formatNumber(avgKm)} <span className="text-xs font-semibold text-slate-500">ק"מ</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ניצולת צי בתקופה</span>
            <CarFront className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {fleetUtilizationPct}%{' '}
            <span className="text-xs font-semibold text-slate-500">
              ({activeVehiclesUsed}/{scopedVehicles.length} רכבים)
            </span>
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-200/70 p-1.5 w-fit no-print">
        {[
          { id: 'vehicles', label: 'לפי רכב', icon: <CarFront className="w-4 h-4" /> },
          { id: 'drivers', label: 'לפי נהג', icon: <Users className="w-4 h-4" /> },
          { id: 'departments', label: 'לפי מחלקה', icon: <Building2 className="w-4 h-4" /> },
          { id: 'matrix', label: 'מטריצה רוחבית וייצוא', icon: <Layers className="w-4 h-4" /> },
        ].map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as ReportSubTab)}
              className={`relative flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="reports-subtab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-xs"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {t.icon}
                <span>{t.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: PER VEHICLE */}
      {subTab === 'vehicles' && (
        <div className="space-y-5">
          {/* Top Vehicles Chart */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-extrabold text-slate-900">רכבים מובילים בנסועה (ק"מ)</h3>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={exportVehiclesExcel}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>אקסל (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportVehiclesCsv}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
            <div className="space-y-2.5">
              {vehicleStats.slice(0, 6).map((s) => {
                const pct = Math.max(4, Math.round((s.totalKm / maxVehicleKm) * 100));
                return (
                  <div key={s.vehicle.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 sm:col-span-3 flex items-center gap-2 truncate">
                      <LicensePlate plateNumber={s.vehicle.plateNumber} size="sm" />
                      <span className="font-bold text-slate-800 truncate">{s.vehicle.model}</span>
                    </div>
                    <div className="col-span-5 sm:col-span-7 h-3 rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: s.totalKm > 0 ? `${pct}%` : '0%' }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-l from-blue-600 to-cyan-500"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-left font-mono font-bold text-slate-800">
                      {formatNumber(s.totalKm)} ק"מ ({s.tripsCount})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Per-Vehicle Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5">רכב ומספר רישוי</th>
                    <th className="px-4 py-3.5">קבוצת מאגר</th>
                    <th className="px-4 py-3.5">הזמנות</th>
                    <th className="px-4 py-3.5">נסיעות</th>
                    <th className="px-4 py-3.5">סה"כ ק"מ</th>
                    <th className="px-4 py-3.5">ממוצע</th>
                    <th className="px-4 py-3.5">מד נוכחי</th>
                    <th className="px-4 py-3.5">החזרה אחרונה</th>
                    <th className="px-4 py-3.5 no-print">פירוט</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vehicleStats.map((s) => (
                    <tr key={s.vehicle.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <LicensePlate plateNumber={s.vehicle.plateNumber} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900 text-xs">{s.vehicle.model}</p>
                            <p className="text-[11px] text-slate-500">{s.vehicle.year}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.vehicle.poolGroup}</td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">{s.bookingsCount}</td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-900">{s.tripsCount}</td>
                      <td className="px-4 py-3 text-xs font-extrabold text-blue-700 font-mono">
                        {formatNumber(s.totalKm)} ק"מ
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">
                        {formatNumber(s.avgKm)} ק"מ
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 font-mono">
                        {formatNumber(s.vehicle.odometer)} ק"מ
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {s.lastReturnDate ? formatHebrewDate(s.lastReturnDate) : '—'}
                      </td>
                      <td className="px-4 py-3 no-print">
                        <button
                          type="button"
                          onClick={() => setDrilldown({ kind: 'vehicle', vehicle: s.vehicle })}
                          className="rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                        >
                          דוח מפורט
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PER DRIVER */}
      {subTab === 'drivers' && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-extrabold text-slate-900">שימוש לפי נהג (ק"מ)</h3>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={exportDriversExcel}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>אקסל (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDriversCsv}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
            <div className="space-y-2.5">
              {driverStats.map((d) => {
                const pct = Math.max(4, Math.round((d.totalKm / maxDriverKm) * 100));
                return (
                  <div key={d.user.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 sm:col-span-3 truncate">
                      <span className="font-bold text-slate-900">{d.user.fullName}</span>
                      <span className="text-[11px] text-slate-500 mr-1.5">({d.dept})</span>
                    </div>
                    <div className="col-span-5 sm:col-span-7 h-3 rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: d.totalKm > 0 ? `${pct}%` : '0%' }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-teal-400"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-left font-mono font-bold text-slate-800">
                      {formatNumber(d.totalKm)} ק"מ ({d.tripsCount})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5">שם מלא</th>
                    <th className="px-4 py-3.5">מחלקה</th>
                    <th className="px-4 py-3.5">רישיון נהיגה</th>
                    <th className="px-4 py-3.5">הושלמו</th>
                    <th className="px-4 py-3.5">פעילות/ממתינות</th>
                    <th className="px-4 py-3.5">נדחו</th>
                    <th className="px-4 py-3.5">סה"כ ק"מ</th>
                    <th className="px-4 py-3.5">רכב עיקרי</th>
                    <th className="px-4 py-3.5 no-print">פירוט</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {driverStats.map((d) => (
                    <tr key={d.user.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-4 py-3 font-bold text-slate-900 text-xs">{d.user.fullName}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{d.dept}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            d.lic.status === 'expired'
                              ? 'bg-rose-100 text-rose-700'
                              : d.lic.status === 'expiring_soon'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {d.lic.label} · {formatHebrewDate(d.user.licenseExpiry)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-900">{d.tripsCount}</td>
                      <td className="px-4 py-3 text-xs text-blue-700 font-bold">{d.activeOrPending}</td>
                      <td className="px-4 py-3 text-xs text-rose-600 font-bold">{d.rejected}</td>
                      <td className="px-4 py-3 text-xs font-extrabold text-emerald-700 font-mono">
                        {formatNumber(d.totalKm)} ק"מ
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{d.primaryVehicleLabel}</td>
                      <td className="px-4 py-3 no-print">
                        <button
                          type="button"
                          onClick={() => setDrilldown({ kind: 'driver', user: d.user })}
                          className="rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                        >
                          דוח מפורט
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PER DEPARTMENT & POOL GROUP */}
      {subTab === 'departments' && (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-extrabold text-slate-900">פילוח שימושים לפי מחלקה</h3>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={exportDepartmentsExcel}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>אקסל (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDepartmentsCsv}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5">מחלקה</th>
                    <th className="px-4 py-3.5">נהגים רשומים</th>
                    <th className="px-4 py-3.5">נסיעות</th>
                    <th className="px-4 py-3.5">סה"כ ק"מ</th>
                    <th className="px-4 py-3.5">ממוצע לנסיעה</th>
                    <th className="px-4 py-3.5">נתח שימוש בצי</th>
                    <th className="px-4 py-3.5">יעד מרכזי</th>
                    <th className="px-4 py-3.5 no-print">פירוט</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departmentStats.map((d) => (
                    <tr key={d.department} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-4 py-3 font-extrabold text-slate-900 text-xs">{d.department}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {d.driversCount}{' '}
                        {d.expiredDrivers > 0 && (
                          <span className="text-rose-600 font-bold">({d.expiredDrivers} פגי תוקף)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-900">{d.tripsCount}</td>
                      <td className="px-4 py-3 text-xs font-extrabold text-blue-700 font-mono">
                        {formatNumber(d.totalKm)} ק"מ
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">
                        {formatNumber(d.avgKm)} ק"מ
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              style={{ width: `${d.sharePct}%` }}
                              className="h-full rounded-full bg-indigo-600"
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-800">{d.sharePct}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{d.topDestination}</td>
                      <td className="px-4 py-3 no-print">
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({ kind: 'department', department: d.department })
                          }
                          className="rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                        >
                          דוח מפורט
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pool Group Breakdown */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 mb-3">פילוח לפי קבוצות מאגר</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {poolGroupStats.map((pg) => (
                <div
                  key={pg.poolGroup}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-sm">{pg.poolGroup}</span>
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                      {pg.vehiclesCount} רכבים
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs text-slate-600">
                    <span>{pg.tripsCount} נסיעות</span>
                    <span className="font-mono font-extrabold text-slate-900">
                      {formatNumber(pg.totalKm)} ק"מ ({pg.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${pg.sharePct}%` }}
                      className="h-full rounded-full bg-blue-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: CROSS MATRIX & EXPORT CENTER */}
      {subTab === 'matrix' && (
        <div className="space-y-5">
          {/* Matrix Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-extrabold text-slate-900">
                מטריצת שימוש רוחבית: מחלקה × קטגוריית רכב
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                בכל תא מוצג מספר הנסיעות והקילומטראז' המצטבר בחתך הצולב
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">מחלקה</th>
                    {CATEGORIES.map((c) => (
                      <th key={c} className="px-3 py-3 text-center">
                        {c}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center bg-slate-100">סה"כ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrixRows.map((row) => (
                    <tr key={row.department} className="hover:bg-blue-50/25">
                      <td className="px-4 py-3 font-extrabold text-slate-900">{row.department}</td>
                      {row.cells.map((cell) => (
                        <td key={cell.category} className="px-3 py-3 text-center">
                          {cell.trips > 0 ? (
                            <div className="inline-flex flex-col items-center rounded-xl bg-blue-50 border border-blue-100 px-2.5 py-1">
                              <span className="font-extrabold text-blue-800">
                                {formatNumber(cell.km)} ק"מ
                              </span>
                              <span className="text-[10px] text-blue-600">{cell.trips} נסיעות</span>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-center bg-slate-50/70 font-extrabold text-slate-900">
                        <div>{formatNumber(row.totalKm)} ק"מ</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          {row.totalTrips} נסיעות
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Export Hub */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm no-print space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">מרכז הפקת דוחות להורדה</h3>
            <div>
              <p className="text-xs font-bold text-emerald-700 mb-2">ייצוא אקסל מעוצב (.xlsx · RTL)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <button
                  type="button"
                  onClick={exportVehiclesExcel}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 py-3 px-4 text-xs font-bold text-emerald-800 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>דוח רכבים (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDriversExcel}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 py-3 px-4 text-xs font-bold text-emerald-800 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>דוח נהגים (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDepartmentsExcel}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 py-3 px-4 text-xs font-bold text-emerald-800 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>דוח מחלקות (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={exportFullWorkbookExcel}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 py-3 px-4 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>חוברת אקסל מלאה (6 גיליונות)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 py-3 px-4 text-xs font-bold text-slate-800 transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>הדפסה / PDF</span>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-500 mb-2">ייצוא טקסט (CSV)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={exportVehiclesCsv}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-200/70 py-2 px-3 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>רכבים (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDriversCsv}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-200/70 py-2 px-3 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>נהגים (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={exportDepartmentsCsv}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-200/70 py-2 px-3 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>מחלקות (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={exportCrossMatrixCsv}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-200/70 py-2 px-3 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>דוח רוחבי (CSV)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Drilldown Dossier Modal */}
      <AnimatePresence>
        {drilldown && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrilldown(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative z-10 w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[90vh] flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-6 py-4 text-white">
                <div className="flex items-center gap-3">
                  {drilldown.kind === 'vehicle' && (
                    <LicensePlate plateNumber={drilldown.vehicle.plateNumber} size="sm" />
                  )}
                  <div>
                    <h3 className="text-base font-extrabold">
                      {drilldown.kind === 'vehicle' && `תיק דוח רכב: ${drilldown.vehicle.model}`}
                      {drilldown.kind === 'driver' && `תיק דוח נהג: ${drilldown.user.fullName}`}
                      {drilldown.kind === 'department' && `דוח מחלקה: ${drilldown.department}`}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {drilldownReports.length} נסיעות בתקופה · סה"כ{' '}
                      {formatNumber(drilldownReports.reduce((s, r) => s + r.distanceKm, 0))} ק"מ
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportSingleDrilldownExcel(drilldown, drilldownReports)}
                    disabled={drilldownReports.length === 0}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>אקסל (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportSingleDrilldownCsv(drilldown, drilldownReports)}
                    disabled={drilldownReports.length === 0}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrilldown(null)}
                    className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto">
                {drilldownReports.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">
                    אין נסיעות מדווחות בטווח המסונן עבור ישות זו.
                  </p>
                ) : (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">תאריך ושעה</th>
                        <th className="px-3 py-2.5">נהג</th>
                        <th className="px-3 py-2.5">רכב</th>
                        <th className="px-3 py-2.5">יעד</th>
                        <th className="px-3 py-2.5">מד מרחק</th>
                        <th className="px-3 py-2.5">מרחק</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {drilldownReports.map((r) => {
                        const v = vehicleMap.get(r.vehicleId);
                        const u = userMap.get(r.userId);
                        return (
                          <tr key={r.id}>
                            <td className="px-3 py-2.5 font-bold text-slate-800 whitespace-nowrap">
                              {formatHebrewDate(r.returnDate)} · {r.returnTime}
                            </td>
                            <td className="px-3 py-2.5">{u?.fullName ?? '—'}</td>
                            <td className="px-3 py-2.5">
                              {v ? `${v.model} (${v.plateNumber})` : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-rose-500" />
                                {r.destination}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-600">
                              {formatNumber(r.startOdometer)} ← {formatNumber(r.endOdometer)}
                            </td>
                            <td className="px-3 py-2.5 font-bold text-emerald-700">
                              +{formatNumber(r.distanceKm)} ק"מ
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
