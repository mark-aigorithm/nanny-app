import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { ADMIN_MAX_PAGE_SIZE, type AdminBooking, type AdminNanny, type PromoCode } from '@nanny-app/shared';

import { fetchBookings, fetchNannies, fetchPromoCodes } from '@admin/lib/api';
import { usePermissions } from '@admin/lib/permissions';

// Reporting sums client-side; fetch the largest allowed page (matches the old
// server-side cap). There is no dedicated stats API yet.
const STATS_PAGE = { page: 1, limit: ADMIN_MAX_PAGE_SIZE };

export type DashboardStats = {
  totalBookings: number;
  pendingApprovals: number;
  grossRevenue: number;
  activeNannies: number;
  pendingNannies: number;
  activePromoCodes: number;
};

export type StatusSlice = { key: string; label: string; count: number };
export type TimePoint = { label: string; count: number };

export type DashboardData = {
  stats: DashboardStats;
  bookingsByStatus: StatusSlice[];
  bookingsOverTime: TimePoint[];
  nannyBreakdown: StatusSlice[];
};

/**
 * Which underlying sections the viewer may read. The dashboard aggregates the
 * Bookings, Users and Promo Codes lists, so an operator without one of them
 * gets a dashboard with that source's tiles and charts left out — rather than a
 * page of 403s.
 */
export type DashboardSources = {
  bookings: boolean;
  nannies: boolean;
  promoCodes: boolean;
};

const BOOKING_STATUS_ORDER: { key: AdminBooking['status']; label: string }[] = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'MISSED', label: 'Missed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'REFUNDED', label: 'Refunded' },
];

const NANNY_STATUS_ORDER: { key: AdminNanny['approvalStatus']; label: string }[] = [
  { key: 'PENDING_REVIEW', label: 'Pending review' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'PENDING_ID', label: 'Awaiting ID' },
];

const DAYS_IN_TREND = 14;

function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shortDay(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function buildBookingTrend(bookings: AdminBooking[]): TimePoint[] {
  const counts = new Map<string, number>();
  for (const booking of bookings) {
    const key = dayKey(new Date(booking.createdAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const today = new Date();
  const points: TimePoint[] = [];
  for (let offset = DAYS_IN_TREND - 1; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - offset);
    points.push({ label: shortDay(day), count: counts.get(dayKey(day)) ?? 0 });
  }
  return points;
}

function countBy<T, K extends string>(items: T[], key: (item: T) => K): Map<K, number> {
  const counts = new Map<K, number>();
  for (const item of items) {
    const value = key(item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/**
 * Aggregates dashboard reporting numbers client-side from the existing list
 * endpoints (no dedicated stats API yet). Cheap at current data volumes.
 */
export function useDashboardStats() {
  const { can } = usePermissions();
  const sources: DashboardSources = {
    bookings: can('bookings', 'VIEW'),
    nannies: can('users', 'VIEW'),
    promoCodes: can('promoCodes', 'VIEW'),
  };

  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'ALL', 'stats'],
    queryFn: () => fetchBookings('ALL', STATS_PAGE),
    enabled: sources.bookings,
  });
  const nanniesQuery = useQuery({
    queryKey: ['admin-nannies', 'ALL', 'stats'],
    queryFn: () => fetchNannies('ALL', STATS_PAGE),
    enabled: sources.nannies,
  });
  const promoQuery = useQuery({
    queryKey: ['promo-codes'],
    queryFn: fetchPromoCodes,
    enabled: sources.promoCodes,
  });

  // Memoised so a disabled query's `[]` fallback doesn't re-run the stats below on every render.
  const bookings = useMemo<AdminBooking[]>(() => bookingsQuery.data?.data ?? [], [bookingsQuery.data]);
  const nannies = useMemo<AdminNanny[]>(() => nanniesQuery.data?.data ?? [], [nanniesQuery.data]);
  const promoCodes = useMemo<PromoCode[]>(() => promoQuery.data ?? [], [promoQuery.data]);

  const data: DashboardData = useMemo(() => {
    const bookingCounts = countBy(bookings, (b) => b.status);
    const nannyCounts = countBy(nannies, (n) => n.approvalStatus);

    const grossRevenue = bookings
      .filter((b) => b.status === 'COMPLETED')
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const pendingBookings = bookingCounts.get('PENDING') ?? 0;
    const pendingNannies = nannyCounts.get('PENDING_REVIEW') ?? 0;

    return {
      stats: {
        totalBookings: bookings.length,
        pendingApprovals: pendingBookings + pendingNannies,
        grossRevenue,
        activeNannies: nannyCounts.get('APPROVED') ?? 0,
        pendingNannies,
        activePromoCodes: promoCodes.filter((p) => p.isActive).length,
      },
      bookingsByStatus: BOOKING_STATUS_ORDER.map(({ key, label }) => ({
        key,
        label,
        count: bookingCounts.get(key) ?? 0,
      })).filter((slice) => slice.count > 0),
      bookingsOverTime: buildBookingTrend(bookings),
      nannyBreakdown: NANNY_STATUS_ORDER.map(({ key, label }) => ({
        key,
        label,
        count: nannyCounts.get(key) ?? 0,
      })).filter((slice) => slice.count > 0),
    };
  }, [bookings, nannies, promoCodes]);

  // A source the viewer can't read is "settled with nothing", not pending —
  // otherwise a disabled query would leave the page loading forever.
  const loaded = (enabled: boolean, hasData: boolean) => !enabled || hasData;

  return {
    data,
    sources,
    isLoading:
      (sources.bookings && bookingsQuery.isLoading) ||
      (sources.nannies && nanniesQuery.isLoading) ||
      (sources.promoCodes && promoQuery.isLoading),
    isFetching: bookingsQuery.isFetching || nanniesQuery.isFetching || promoQuery.isFetching,
    // True once every permitted query has loaded at least once — lets the page
    // tell a first-load failure (show a full error) apart from a background
    // refetch failure (keep the numbers, show a non-blocking banner).
    hasData:
      loaded(sources.bookings, bookingsQuery.data != null) &&
      loaded(sources.nannies, nanniesQuery.data != null) &&
      loaded(sources.promoCodes, promoQuery.data != null),
    error: bookingsQuery.error ?? nanniesQuery.error ?? promoQuery.error,
    refetch: () => {
      void bookingsQuery.refetch();
      void nanniesQuery.refetch();
      void promoQuery.refetch();
    },
  };
}
