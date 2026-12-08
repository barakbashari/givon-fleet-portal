import type { Booking, LicenseStatus } from '../types';

export function getLicenseStatus(licenseExpiry: string): {
  status: LicenseStatus;
  daysRemaining: number;
  label: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${licenseExpiry}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) {
    return { status: 'expired', daysRemaining: -1, label: 'תאריך לא תקין' };
  }
  const diffMs = expiry.getTime() - today.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    return { status: 'expired', daysRemaining, label: 'פג תוקף' };
  }
  if (daysRemaining <= 30) {
    return { status: 'expiring_soon', daysRemaining, label: `פג בעוד ${daysRemaining} ימים` };
  }
  return { status: 'valid', daysRemaining, label: 'בתוקף' };
}

export function formatHebrewDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('he-IL');
}

export function hasTimeOverlap(
  bookings: Booking[],
  vehicleId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeBookingId?: string
): Booking | undefined {
  return bookings.find((b) => {
    if (b.id === excludeBookingId) return false;
    if (b.vehicleId !== vehicleId) return false;
    if (b.date !== date) return false;
    if (b.status !== 'pending' && b.status !== 'approved') return false;
    return startTime < b.endTime && endTime > b.startTime;
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function getNowTimeHHmm(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
