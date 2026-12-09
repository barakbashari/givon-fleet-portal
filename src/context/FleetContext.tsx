import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_ADMIN_PIN,
  INITIAL_BOOKINGS,
  INITIAL_TRIP_REPORTS,
  INITIAL_USERS,
  INITIAL_VEHICLES,
} from '../data/initialData';
import type {
  ActiveTab,
  AppRole,
  Booking,
  ToastItem,
  TripReport,
  User,
  Vehicle,
  VehicleStatus,
} from '../types';
import { formatHebrewDate, getLicenseStatus, hasTimeOverlap } from '../utils/fleetHelpers';

const STORAGE_KEY = 'givon_fleet_portal_v2';

interface PersistedState {
  vehicles: Vehicle[];
  users: User[];
  bookings: Booking[];
  tripReports: TripReport[];
  adminPin: string;
  role: AppRole;
  currentUserId: string;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.vehicles) && Array.isArray(parsed.users)) {
        return {
          vehicles: parsed.vehicles,
          users: parsed.users,
          bookings: Array.isArray(parsed.bookings) ? parsed.bookings : INITIAL_BOOKINGS,
          tripReports: Array.isArray(parsed.tripReports) ? parsed.tripReports : INITIAL_TRIP_REPORTS,
          adminPin: typeof parsed.adminPin === 'string' && parsed.adminPin ? parsed.adminPin : DEFAULT_ADMIN_PIN,
          role: parsed.role === 'admin' ? 'admin' : 'user',
          currentUserId:
            typeof parsed.currentUserId === 'string' && parsed.users.some((u) => u.id === parsed.currentUserId)
              ? parsed.currentUserId
              : parsed.users[0]?.id ?? '',
        };
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return {
    vehicles: INITIAL_VEHICLES,
    users: INITIAL_USERS,
    bookings: INITIAL_BOOKINGS,
    tripReports: INITIAL_TRIP_REPORTS,
    adminPin: DEFAULT_ADMIN_PIN,
    role: 'user',
    currentUserId: INITIAL_USERS[0].id,
  };
}

interface NewBookingPayload {
  vehicleId: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  purpose: string;
}

interface ReturnTripPayload {
  bookingId: string;
  destination: string;
  endOdometer: number;
  distanceKm: number;
  returnDate: string;
  returnTime: string;
  notes?: string;
}

interface NewVehiclePayload {
  plateNumber: string;
  model: string;
  year: number;
  category: Vehicle['category'];
  poolGroup: Vehicle['poolGroup'];
  odometer: number;
  fuelType: string;
  seats: number;
  image: string;
}

interface UpdateVehiclePayload {
  plateNumber: string;
  model: string;
  year: number;
  category: Vehicle['category'];
  poolGroup: Vehicle['poolGroup'];
  odometer: number;
  fuelType: string;
  seats: number;
  status: VehicleStatus;
  maintenanceNote?: string;
  image: string;
}

interface FleetContextValue {
  vehicles: Vehicle[];
  users: User[];
  bookings: Booking[];
  tripReports: TripReport[];
  role: AppRole;
  currentUser: User | null;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  adminPin: string;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;

  // Auth / Switcher
  switchToUser: (userId: string) => void;
  switchToAdmin: (pin: string) => boolean;
  updateAdminPin: (newPin: string) => void;

  // Booking & Trip flows
  createBooking: (payload: NewBookingPayload) => { ok: boolean; error?: string };
  cancelBooking: (bookingId: string) => void;
  approveBooking: (bookingId: string) => { ok: boolean; error?: string };
  rejectBooking: (bookingId: string, reason: string) => void;
  submitTripReturn: (payload: ReturnTripPayload) => { ok: boolean; error?: string };

  // Admin: Fleet CRUD
  addVehicle: (payload: NewVehiclePayload) => { ok: boolean; error?: string };
  updateVehicle: (vehicleId: string, updates: UpdateVehiclePayload) => { ok: boolean; error?: string };
  updateVehicleStatus: (vehicleId: string, status: VehicleStatus, note?: string) => void;
  deleteVehicle: (vehicleId: string) => void;

  // Admin: Users CRUD
  addUser: (fullName: string, licenseExpiry: string, department?: string) => { ok: boolean; error?: string };
  updateUser: (userId: string, updates: Partial<Pick<User, 'fullName' | 'licenseExpiry' | 'department'>>) => void;
  deleteUser: (userId: string) => void;

  // Backup / Reset
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const FleetContext = createContext<FleetContextValue | null>(null);

export const FleetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadInitialState(), []);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initial.vehicles);
  const [users, setUsers] = useState<User[]>(initial.users);
  const [bookings, setBookings] = useState<Booking[]>(initial.bookings);
  const [tripReports, setTripReports] = useState<TripReport[]>(initial.tripReports);
  const [adminPin, setAdminPin] = useState<string>(initial.adminPin);
  const [role, setRole] = useState<AppRole>(initial.role);
  const [currentUserId, setCurrentUserId] = useState<string>(initial.currentUserId);
  const [activeTab, setActiveTab] = useState<ActiveTab>('fleet');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const stateToSave: PersistedState = {
      vehicles,
      users,
      bookings,
      tripReports,
      adminPin,
      role,
      currentUserId,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
    } catch {
      // ignore storage quota errors
    }
  }, [vehicles, users, bookings, tripReports, adminPin, role, currentUserId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? users[0] ?? null,
    [users, currentUserId]
  );

  const switchToUser = useCallback(
    (userId: string) => {
      const found = users.find((u) => u.id === userId);
      if (!found) return;
      setRole('user');
      setCurrentUserId(found.id);
      if (activeTab === 'users' || activeTab === 'admin_fleet') {
        setActiveTab('fleet');
      }
      pushToast({
        type: 'info',
        title: `מחובר כעת: ${found.fullName}`,
        message: 'מצב משתמש רגיל פעיל',
      });
    },
    [users, activeTab, pushToast]
  );

  const switchToAdmin = useCallback(
    (pin: string) => {
      if (pin.trim() !== adminPin) {
        return false;
      }
      setRole('admin');
      pushToast({
        type: 'success',
        title: 'התחברת כמנהל הפורטל',
        message: 'הרשאות ניהול מלאות זמינות כעת',
      });
      return true;
    },
    [adminPin, pushToast]
  );

  const updateAdminPin = useCallback(
    (newPin: string) => {
      const cleaned = newPin.trim();
      if (cleaned.length < 4) return;
      setAdminPin(cleaned);
      pushToast({ type: 'success', title: 'קוד המנהל עודכן בהצלחה' });
    },
    [pushToast]
  );

  const createBooking = useCallback(
    (payload: NewBookingPayload) => {
      if (!currentUser) {
        return { ok: false, error: 'לא נבחר משתמש פעיל' };
      }
      const lic = getLicenseStatus(currentUser.licenseExpiry);
      if (lic.status === 'expired') {
        return {
          ok: false,
          error: `תוקף רישיון הנהיגה של ${currentUser.fullName} פג — לא ניתן להזמין רכב עד לעדכון הרישיון אצל המנהל.`,
        };
      }
      const vehicle = vehicles.find((v) => v.id === payload.vehicleId);
      if (!vehicle) {
        return { ok: false, error: 'הרכב המבוקש לא נמצא במאגר' };
      }
      if (vehicle.status === 'maintenance') {
        return { ok: false, error: 'הרכב נמצא כעת בטיפול או בבדיקה ואינו זמין להזמנה' };
      }
      if (payload.startTime >= payload.endTime) {
        return { ok: false, error: 'שעת הסיום חייבת להיות מאוחרת משעת ההתחלה' };
      }
      const conflict = hasTimeOverlap(bookings, payload.vehicleId, payload.date, payload.startTime, payload.endTime);
      if (conflict) {
        return {
          ok: false,
          error: `קיימת התנגשות עם הזמנה קיימת בתאריך זה (${conflict.startTime}–${conflict.endTime}).`,
        };
      }

      const newBooking: Booking = {
        id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        vehicleId: payload.vehicleId,
        userId: currentUser.id,
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        location: payload.location.trim(),
        purpose: payload.purpose.trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      setBookings((prev) => [newBooking, ...prev]);
      pushToast({
        type: 'success',
        title: 'הבקשה נשלחה לאישור מנהל',
        message: `${vehicle.model} (${vehicle.plateNumber}) לתאריך ${formatHebrewDate(payload.date)}`,
      });
      return { ok: true };
    },
    [currentUser, vehicles, bookings, pushToast]
  );

  const cancelBooking = useCallback(
    (bookingId: string) => {
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId && b.status === 'pending' ? { ...b, status: 'cancelled' } : b))
      );
      pushToast({ type: 'info', title: 'הבקשה בוטלה' });
    },
    [pushToast]
  );

  const approveBooking = useCallback(
    (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'בקשה לא נמצאה' };
      const vehicle = vehicles.find((v) => v.id === target.vehicleId);
      if (!vehicle) return { ok: false, error: 'רכב לא נמצא' };
      if (vehicle.status === 'maintenance') {
        return { ok: false, error: 'הרכב נמצא בטיפול כרגע' };
      }
      const activeForVehicle = bookings.find(
        (b) => b.id !== bookingId && b.vehicleId === target.vehicleId && b.status === 'approved'
      );
      if (activeForVehicle) {
        return { ok: false, error: 'לרכב זה כבר יש הקצאה פעילה שטרם הוחזרה' };
      }

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, status: 'approved', reviewedAt: new Date().toISOString() } : b
        )
      );
      setVehicles((prev) =>
        prev.map((v) => (v.id === target.vehicleId ? { ...v, status: 'in_use' } : v))
      );
      pushToast({
        type: 'success',
        title: 'הבקשה אושרה והרכב הוקצה',
        message: `${vehicle.model} (${vehicle.plateNumber})`,
      });
      return { ok: true };
    },
    [bookings, vehicles, pushToast]
  );

  const rejectBooking = useCallback(
    (bookingId: string, reason: string) => {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'rejected',
                reviewedAt: new Date().toISOString(),
                rejectionReason: reason.trim() || 'נדחה על ידי מנהל הצי',
              }
            : b
        )
      );
      pushToast({ type: 'warning', title: 'הבקשה נדחתה' });
    },
    [pushToast]
  );

  const submitTripReturn = useCallback(
    (payload: ReturnTripPayload) => {
      const target = bookings.find((b) => b.id === payload.bookingId);
      if (!target || target.status !== 'approved') {
        return { ok: false, error: 'הקצאה פעילה לא נמצאה' };
      }
      const vehicle = vehicles.find((v) => v.id === target.vehicleId);
      if (!vehicle) return { ok: false, error: 'רכב לא נמצא' };

      if (payload.endOdometer < vehicle.odometer) {
        return {
          ok: false,
          error: `קריאת מד המרחק בהחזרה (${payload.endOdometer.toLocaleString()}) אינה יכולה להיות נמוכה מהמד הנוכחי (${vehicle.odometer.toLocaleString()}).`,
        };
      }
      if (payload.distanceKm < 0) {
        return { ok: false, error: 'מרחק הנסיעה חייב להיות 0 ק"מ ומעלה' };
      }

      const report: TripReport = {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        bookingId: target.id,
        vehicleId: vehicle.id,
        userId: target.userId,
        destination: payload.destination.trim(),
        startOdometer: vehicle.odometer,
        endOdometer: payload.endOdometer,
        distanceKm: payload.distanceKm,
        returnDate: payload.returnDate,
        returnTime: payload.returnTime,
        notes: payload.notes?.trim() || undefined,
        submittedAt: new Date().toISOString(),
      };

      setTripReports((prev) => [report, ...prev]);
      setBookings((prev) =>
        prev.map((b) => (b.id === target.id ? { ...b, status: 'completed' } : b))
      );
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicle.id ? { ...v, odometer: payload.endOdometer, status: 'available' } : v
        )
      );
      pushToast({
        type: 'success',
        title: 'החזרת הרכב דווחה בהצלחה!',
        message: `${vehicle.model} הוחזר למאגר (+${payload.distanceKm} ק"מ)`,
      });
      return { ok: true };
    },
    [bookings, vehicles, pushToast]
  );

  const addVehicle = useCallback(
    (payload: NewVehiclePayload) => {
      const normalizedPlate = payload.plateNumber.trim();
      if (!normalizedPlate) return { ok: false, error: 'יש להזין מספר רכב' };
      if (vehicles.some((v) => v.plateNumber === normalizedPlate)) {
        return { ok: false, error: 'מספר רכב זה כבר קיים במאגר' };
      }
      const newVehicle: Vehicle = {
        id: `v-${Date.now()}`,
        plateNumber: normalizedPlate,
        model: payload.model.trim(),
        year: payload.year,
        category: payload.category,
        poolGroup: payload.poolGroup,
        status: 'available',
        image: payload.image.trim() || 'vehicles/kia-picanto.jpg',
        odometer: Math.max(0, payload.odometer),
        fuelType: payload.fuelType.trim() || 'בנזין',
        seats: Math.max(2, payload.seats),
      };
      setVehicles((prev) => [newVehicle, ...prev]);
      pushToast({
        type: 'success',
        title: 'רכב נוסף למאגר',
        message: `${newVehicle.model} (${newVehicle.plateNumber})`,
      });
      return { ok: true };
    },
    [vehicles, pushToast]
  );

  const updateVehicle = useCallback(
    (vehicleId: string, updates: UpdateVehiclePayload) => {
      const normalizedPlate = updates.plateNumber.trim();
      if (!normalizedPlate) return { ok: false, error: 'יש להזין מספר רכב' };
      if (!updates.model.trim()) return { ok: false, error: 'יש להזין דגם רכב' };
      if (vehicles.some((v) => v.id !== vehicleId && v.plateNumber === normalizedPlate)) {
        return { ok: false, error: 'מספר רכב זה כבר שייך לרכב אחר במאגר' };
      }

      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                plateNumber: normalizedPlate,
                model: updates.model.trim(),
                year: updates.year,
                category: updates.category,
                poolGroup: updates.poolGroup,
                odometer: Math.max(0, updates.odometer),
                fuelType: updates.fuelType.trim() || 'בנזין',
                seats: Math.max(2, updates.seats),
                status: updates.status,
                maintenanceNote:
                  updates.status === 'maintenance'
                    ? updates.maintenanceNote?.trim() || 'בטיפול / השבתה זמנית'
                    : undefined,
                image: updates.image.trim() || v.image,
              }
            : v
        )
      );

      pushToast({
        type: 'success',
        title: 'פרטי הרכב עודכנו בהצלחה',
        message: `${updates.model.trim()} (${normalizedPlate})`,
      });
      return { ok: true };
    },
    [vehicles, pushToast]
  );

  const updateVehicleStatus = useCallback(
    (vehicleId: string, status: VehicleStatus, note?: string) => {
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                status,
                maintenanceNote: status === 'maintenance' ? note || 'בטיפול / השבתה זמנית' : undefined,
              }
            : v
        )
      );
      pushToast({ type: 'info', title: 'סטטוס הרכב עודכן' });
    },
    [pushToast]
  );

  const deleteVehicle = useCallback(
    (vehicleId: string) => {
      setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
      setBookings((prev) => prev.filter((b) => b.vehicleId !== vehicleId || b.status === 'completed'));
      pushToast({ type: 'warning', title: 'הרכב הוסר מהמאגר' });
    },
    [pushToast]
  );

  const addUser = useCallback(
    (fullName: string, licenseExpiry: string, department?: string) => {
      const name = fullName.trim();
      if (!name) return { ok: false, error: 'יש להזין שם מלא' };
      if (!licenseExpiry) return { ok: false, error: 'יש להזין תאריך תוקף רישיון נהיגה' };

      const newUser: User = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        fullName: name,
        licenseExpiry,
        department: department?.trim() || 'כללי',
        createdAt: new Date().toISOString(),
      };
      setUsers((prev) => [newUser, ...prev]);
      pushToast({
        type: 'success',
        title: 'משתמש חדש נוסף בהצלחה',
        message: name,
      });
      return { ok: true };
    },
    [pushToast]
  );

  const updateUser = useCallback(
    (userId: string, updates: Partial<Pick<User, 'fullName' | 'licenseExpiry' | 'department'>>) => {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updates } : u)));
      pushToast({ type: 'success', title: 'פרטי המשתמש עודכנו' });
    },
    [pushToast]
  );

  const deleteUser = useCallback(
    (userId: string) => {
      setUsers((prev) => {
        const next = prev.filter((u) => u.id !== userId);
        if (currentUserId === userId) {
          setCurrentUserId(next[0]?.id ?? '');
        }
        return next;
      });
      pushToast({ type: 'warning', title: 'המשתמש הוסר מהמערכת' });
    },
    [currentUserId, pushToast]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        vehicles,
        users,
        bookings,
        tripReports,
      },
      null,
      2
    );
  }, [vehicles, users, bookings, tripReports]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const data = JSON.parse(jsonText);
        if (!Array.isArray(data.vehicles) || !Array.isArray(data.users)) {
          return { ok: false, error: 'קובץ הגיבוי אינו תקין' };
        }
        setVehicles(data.vehicles);
        setUsers(data.users);
        setBookings(Array.isArray(data.bookings) ? data.bookings : []);
        setTripReports(Array.isArray(data.tripReports) ? data.tripReports : []);
        if (data.users[0]?.id) setCurrentUserId(data.users[0].id);
        pushToast({ type: 'success', title: 'הנתונים יובאו בהצלחה' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'שגיאה בקריאת קובץ ה-JSON' };
      }
    },
    [pushToast]
  );

  const resetDemoData = useCallback(() => {
    setVehicles(INITIAL_VEHICLES);
    setUsers(INITIAL_USERS);
    setBookings(INITIAL_BOOKINGS);
    setTripReports(INITIAL_TRIP_REPORTS);
    setAdminPin(DEFAULT_ADMIN_PIN);
    setCurrentUserId(INITIAL_USERS[0].id);
    pushToast({ type: 'info', title: 'נתוני המערכת אופסו לברירת המחדל' });
  }, [pushToast]);

  const value: FleetContextValue = {
    vehicles,
    users,
    bookings,
    tripReports,
    role,
    currentUser,
    activeTab,
    setActiveTab,
    adminPin,
    toasts,
    dismissToast,
    pushToast,
    switchToUser,
    switchToAdmin,
    updateAdminPin,
    createBooking,
    cancelBooking,
    approveBooking,
    rejectBooking,
    submitTripReturn,
    addVehicle,
    updateVehicle,
    updateVehicleStatus,
    deleteVehicle,
    addUser,
    updateUser,
    deleteUser,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  };

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
};

export function useFleet(): FleetContextValue {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error('useFleet must be used inside FleetProvider');
  return ctx;
}
