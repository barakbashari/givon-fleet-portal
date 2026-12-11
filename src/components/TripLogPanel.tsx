import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, FileSpreadsheet, MapPin, Route, Search } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { downloadExcelWorkbook } from '../utils/excelExport';
import { formatHebrewDate, formatNumber } from '../utils/fleetHelpers';
import { LicensePlate } from './LicensePlate';

export const TripLogPanel: React.FC = () => {
  const { tripReports, vehicles, users } = useFleet();
  const [search, setSearch] = useState('');

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tripReports
      .map((r) => ({
        report: r,
        vehicle: vehicles.find((v) => v.id === r.vehicleId),
        driver: users.find((u) => u.id === r.userId),
      }))
      .filter(({ report, vehicle, driver }) => {
        if (!q) return true;
        const hay = `${report.destination} ${vehicle?.model ?? ''} ${vehicle?.plateNumber ?? ''} ${
          driver?.fullName ?? ''
        } ${report.notes ?? ''}`.toLowerCase();
        return hay.includes(q);
      });
  }, [tripReports, vehicles, users, search]);

  const exportCsv = () => {
    const headers = [
      'תאריך החזרה',
      'שעת החזרה',
      'נהג',
      'דגם רכב',
      'מספר רכב',
      'יעד',
      'ק"מ התחלה',
      'ק"מ החזרה',
      'מרחק (ק"מ)',
      'הערות',
    ];
    const rows = enriched.map(({ report, vehicle, driver }) => [
      formatHebrewDate(report.returnDate),
      report.returnTime,
      driver?.fullName ?? 'לא ידוע',
      vehicle?.model ?? 'רכב',
      vehicle?.plateNumber ?? '',
      report.destination,
      String(report.startOdometer),
      String(report.endOdometer),
      String(report.distanceKm),
      (report.notes ?? '').replace(/"/g, '""'),
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${cell}"`).join(','))
        .join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `givon-trip-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    downloadExcelWorkbook(`givon-trip-log-${new Date().toISOString().slice(0, 10)}.xlsx`, [
      {
        name: 'יומן נסיעות',
        headers: [
          'תאריך החזרה',
          'שעת החזרה',
          'נהג',
          'דגם רכב',
          'מספר רכב',
          'יעד',
          'ק"מ התחלה',
          'ק"מ החזרה',
          'מרחק (ק"מ)',
          'הערות',
        ],
        rows: enriched.map(({ report, vehicle, driver }) => [
          formatHebrewDate(report.returnDate),
          report.returnTime,
          driver?.fullName ?? 'לא ידוע',
          vehicle?.model ?? 'רכב',
          vehicle?.plateNumber ?? '',
          report.destination,
          report.startOdometer,
          report.endOdometer,
          report.distanceKm,
          report.notes ?? '',
        ]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">יומן נסיעות והחזרות רכב</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            תיעוד מלא של יעדים, קריאות ק"מ, מרחקים ותאריכי החזרה למאגר
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש נהג, יעד או רכב..."
              className="rounded-2xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={exportExcel}
            disabled={enriched.length === 0}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>ייצוא לאקסל (.xlsx)</span>
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={exportCsv}
            disabled={enriched.length === 0}
            className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 disabled:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </motion.button>
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/75 p-12 text-center">
          <p className="text-base font-bold text-slate-700">אין דיווחי נסיעה תואמים</p>
          <p className="text-sm text-slate-500 mt-1">כאשר נהגים ידווחו החזרת רכב, הנתונים יופיעו כאן.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">תאריך ושעת החזרה</th>
                  <th className="px-4 py-3.5">נהג</th>
                  <th className="px-4 py-3.5">רכב ומספר רישוי</th>
                  <th className="px-4 py-3.5">יעד</th>
                  <th className="px-4 py-3.5">מד מרחק (ק"מ)</th>
                  <th className="px-4 py-3.5">מרחק נסיעה</th>
                  <th className="px-4 py-3.5">הערות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enriched.map(({ report, vehicle, driver }) => (
                  <tr key={report.id} className="hover:bg-blue-50/35 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-bold text-slate-900 text-xs">
                        {formatHebrewDate(report.returnDate)}
                      </div>
                      <div className="text-[11px] text-slate-500">{report.returnTime}</div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-slate-800 text-xs">
                      {driver?.fullName ?? 'לא ידוע'}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                        <span className="text-xs font-semibold text-slate-800">
                          {vehicle?.model ?? 'רכב שהוסר'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        {report.destination}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 font-mono">
                      {formatNumber(report.startOdometer)} ←{' '}
                      <span className="font-bold text-slate-900">{formatNumber(report.endOdometer)}</span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <Route className="w-3 h-3" />+{formatNumber(report.distanceKm)} ק"מ
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[200px] truncate">
                      {report.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
