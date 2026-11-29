import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
}

export function formatDate(date) {
  if (!date) return '-';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(date));
}

export function getInitials(firstName, lastName) {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase();
}

const GREEN = 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30';
const AMBER = 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30';
const RED = 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30';
const BLUE = 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30';
const INDIGO = 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30';
const ORANGE = 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-600/20 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30';
const SLATE = 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40';

export function getStatusColor(status) {
  const colors = {
    ACTIVE: GREEN,
    RESOLVED: GREEN,
    PAID: GREEN,
    AVAILABLE: GREEN,
    CHECKED_IN: GREEN,
    COMPLETED: GREEN,
    NEW: GREEN,
    IN_USE: GREEN,
    FOUND: GREEN,
    SUCCESS: GREEN,
    ENABLED: GREEN,
    PENDING: AMBER,
    OTP_SENT: AMBER,
    FAIR: AMBER,
    UNDER_REPAIR: AMBER,
    ON_LEAVE: AMBER,
    ON_HOLD: AMBER,
    EXPIRING_SOON: AMBER,
    PARTIAL: AMBER,
    SUSPENDED: RED,
    OVERDUE: RED,
    DAMAGED: RED,
    LOST: RED,
    MISSING: RED,
    FAILED: RED,
    DISABLED: RED,
    EXPIRED: RED,
    REJECTED: RED,
    URGENT: RED,
    HIGH: RED,
    OPEN: BLUE,
    VERIFIED: BLUE,
    SENT: BLUE,
    GOOD: BLUE,
    PRICE_SET: BLUE,
    SERVICE: BLUE,
    ASSIGNED: BLUE,
    IN_PROGRESS: INDIGO,
    OCCUPIED: INDIGO,
    SCHEDULED: INDIGO,
    UNEXPECTED: INDIGO,
    TRIAL: INDIGO,
    CATALOG_UPDATED: INDIGO,
    INSPECTION: INDIGO,
    POOR: ORANGE,
    REPAIR: ORANGE,
    MEDIUM: AMBER,
    LOW: SLATE,
    CHECKED_OUT: SLATE,
    READ: SLATE,
    IN_STORAGE: SLATE,
    DISPOSED: SLATE,
    CANCELLED: SLATE,
    CLOSED: SLATE,
    EXITED: SLATE,
    DISMISSED: SLATE,
    PRICE_RESET: SLATE,
  };
  return colors[status] || SLATE;
}
