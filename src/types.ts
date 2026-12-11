export type VehicleStatus = 'available' | 'in_use' | 'maintenance';

export type VehicleCategory =
  | 'עירוני קומפקטי'
  | 'סופר-מיני היברידי'
  | 'משפחתית היברידית'
  | 'סטיישן'
  | 'מסחרי קל'
  | 'טנדר 4×4';

export type PoolGroup = 'תחבורה שוטף' | 'מאגר מחלקתי' | 'שינוע ותפעול';

export interface Vehicle {
  id: string;
  plateNumber: string;
  model: string;
  year: number;
  category: VehicleCategory;
  poolGroup: PoolGroup;
  status: VehicleStatus;
  image: string; // relative path under vehicles/ or full https URL
  odometer: number;
  fuelType: string;
  seats: number;
  maintenanceNote?: string;
}

export type LicenseStatus = 'valid' | 'expiring_soon' | 'expired';

export interface User {
  id: string;
  fullName: string;
  licenseExpiry: string; // YYYY-MM-DD
  department?: string;
  createdAt: string;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  vehicleId: string;
  userId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  purpose: string;
  status: BookingStatus;
  createdAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface TripReport {
  id: string;
  bookingId: string;
  vehicleId: string;
  userId: string;
  destination: string;
  startOdometer: number;
  endOdometer: number;
  distanceKm: number;
  returnDate: string; // YYYY-MM-DD
  returnTime: string; // HH:mm
  notes?: string;
  submittedAt: string;
}

export type UnavailabilityReason =
  | 'טיפול תקופתי'
  | 'טסט / רישוי'
  | 'תקלה / תיקון'
  | 'שריון מיוחד'
  | 'אחר';

export interface VehicleUnavailability {
  id: string;
  vehicleId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: UnavailabilityReason;
  notes?: string;
  createdAt: string;
}

export type ActiveTab =
  | 'fleet'
  | 'requests'
  | 'planner'
  | 'triplog'
  | 'reports'
  | 'users'
  | 'admin_fleet';

export type AppRole = 'user' | 'admin';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}
