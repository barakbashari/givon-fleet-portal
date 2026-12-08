import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Car, CheckCircle2, Clock, Route, Sparkles } from 'lucide-react';
import { useFleet } from '../context/FleetContext';

function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 500;
    const startTime = performance.now();

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span>{display.toLocaleString('he-IL')}</span>;
}

export const HeroStats: React.FC = () => {
  const { vehicles, bookings, tripReports, role, currentUser, setActiveTab } = useFleet();

  const totalVehicles = vehicles.length;
  const availableCount = vehicles.filter((v) => v.status === 'available').length;
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const myActiveCount = currentUser
    ? bookings.filter((b) => b.userId === currentUser.id && b.status === 'approved').length
    : 0;
  const totalDistance = tripReports.reduce((acc, r) => acc + r.distanceKm, 0);

  const stats = [
    {
      label: 'סה"כ רכבים במאגר',
      value: totalVehicles,
      suffix: 'רכבים',
      icon: <Car className="w-5 h-5" />,
      accent: 'from-slate-800 to-slate-900 text-white',
      iconBg: 'bg-white/15 text-blue-300',
      onClick: () => setActiveTab('fleet'),
    },
    {
      label: 'פנויים להזמנה כעת',
      value: availableCount,
      suffix: 'זמינים',
      icon: <CheckCircle2 className="w-5 h-5" />,
      accent: 'from-white to-emerald-50/60 text-slate-900 border border-emerald-200/80',
      iconBg: 'bg-emerald-100 text-emerald-600',
      onClick: () => setActiveTab('fleet'),
    },
    {
      label: role === 'admin' ? 'ממתינות לאישור מנהל' : 'נסיעות פעילות לדיווח',
      value: role === 'admin' ? pendingCount : myActiveCount,
      suffix: role === 'admin' ? 'בקשות' : 'פעילות',
      icon: <Clock className="w-5 h-5" />,
      accent: 'from-white to-amber-50/70 text-slate-900 border border-amber-200/80',
      iconBg: 'bg-amber-100 text-amber-600',
      onClick: () => setActiveTab('requests'),
    },
    {
      label: 'סה"כ ק"מ מדווחים',
      value: totalDistance,
      suffix: 'ק"מ',
      icon: <Route className="w-5 h-5" />,
      accent: 'from-white to-blue-50/70 text-slate-900 border border-blue-200/80',
      iconBg: 'bg-blue-100 text-blue-600',
      onClick: () => setActiveTab('triplog'),
    },
  ];

  return (
    <section className="mb-7">
      {/* Compact Executive Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-slate-950 via-slate-900 to-blue-950 px-6 py-6 sm:px-8 sm:py-7 text-white shadow-xl shadow-slate-900/15 mb-5"
      >
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-12 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />

        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-200 backdrop-blur-sm mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              <span>מערכת חכמה לניהול צי הרכבים התפעולי</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              מאגר רכבי גבעון — זמינות, הזמנות ובקרה
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 max-w-2xl leading-relaxed">
              בחרו רכב פנוי מהמאגר, שלחו בקשה לתאריך ומיקום מדויקים, ודווחו בסיום הנסיעה על ק"מ, יעד ושעת החזרה.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setActiveTab('requests')}
              className="rounded-2xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-colors cursor-pointer"
            >
              {role === 'admin' ? `תור אישורים (${pendingCount})` : 'הנסיעות וההזמנות שלי'}
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {stats.map((stat, idx) => (
          <motion.button
            key={stat.label}
            type="button"
            onClick={stat.onClick}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -3, transition: { duration: 0.18 } }}
            className={`group flex items-center justify-between rounded-2xl bg-gradient-to-br p-4 sm:p-5 text-right shadow-sm transition-shadow hover:shadow-md cursor-pointer ${stat.accent}`}
          >
            <div>
              <p
                className={`text-xs font-medium ${
                  idx === 0 ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {stat.label}
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  <AnimatedCounter value={stat.value} />
                </span>
                <span
                  className={`text-xs font-semibold ${
                    idx === 0 ? 'text-blue-200' : 'text-slate-500'
                  }`}
                >
                  {stat.suffix}
                </span>
              </div>
            </div>
            <div className={`rounded-2xl p-3 transition-transform group-hover:scale-110 ${stat.iconBg}`}>
              {stat.icon}
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
};
