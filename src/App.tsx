import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { FleetProvider, useFleet } from './context/FleetContext';
import { AdminFleetPanel } from './components/AdminFleetPanel';
import { AdminUsersPanel } from './components/AdminUsersPanel';
import { BookingModal } from './components/BookingModal';
import { FleetGrid } from './components/FleetGrid';
import { HeroStats } from './components/HeroStats';
import { MonthlyPlannerPanel } from './components/MonthlyPlannerPanel';
import { Navbar } from './components/Navbar';
import { ReportsPanel } from './components/ReportsPanel';
import { RequestsPanel } from './components/RequestsPanel';
import { ReturnTripModal } from './components/ReturnTripModal';
import { RoleLoginModal } from './components/RoleLoginModal';
import { ToastContainer } from './components/ToastContainer';
import { TripLogPanel } from './components/TripLogPanel';
import type { Booking, Vehicle } from './types';

function PortalContent() {
  const { activeTab, role } = useFleet();
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [bookingVehicle, setBookingVehicle] = useState<Vehicle | null>(null);
  const [returnBooking, setReturnBooking] = useState<Booking | null>(null);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar onOpenRoleModal={() => setIsRoleModalOpen(true)} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <HeroStats />

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'fleet' && (
              <FleetGrid onSelectVehicleForBooking={(v) => setBookingVehicle(v)} />
            )}
            {activeTab === 'requests' && (
              <RequestsPanel onOpenReturnModal={(b) => setReturnBooking(b)} />
            )}
            {activeTab === 'planner' && <MonthlyPlannerPanel />}
            {activeTab === 'triplog' && <TripLogPanel />}
            {activeTab === 'reports' && <ReportsPanel />}
            {activeTab === 'users' && role === 'admin' && <AdminUsersPanel />}
            {activeTab === 'admin_fleet' && role === 'admin' && <AdminFleetPanel />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/60 py-5 text-center text-xs text-slate-500">
        פורטל ניהול רכבי מאגר גבעון · זמינות, הקצאות ודיווחי נסיעה בזמן אמת
      </footer>

      <RoleLoginModal isOpen={isRoleModalOpen} onClose={() => setIsRoleModalOpen(false)} />
      <BookingModal vehicle={bookingVehicle} onClose={() => setBookingVehicle(null)} />
      <ReturnTripModal booking={returnBooking} onClose={() => setReturnBooking(null)} />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FleetProvider>
        <PortalContent />
      </FleetProvider>
    </MotionConfig>
  );
}
