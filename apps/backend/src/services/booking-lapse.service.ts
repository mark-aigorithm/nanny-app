import { BookingStatus } from '@nanny-app/shared';

import { prisma } from '@backend/db/prisma';
import {
  bookingInclude,
  returnUnpaidCredits,
  type BookingWithRelations,
} from '@backend/services/booking.service';
import { bookingPaymentInProgress } from '@backend/services/paymob.service';

/**
 * Closes bookings whose time has passed without anything happening to them.
 * Nothing else ever does: a booking only leaves CONFIRMED when the nanny checks
 * in, so a visit she never turned up for stayed "upcoming" on the mother's Home
 * screen indefinitely.
 *
 * - CONFIRMED (paid) and past its end time → MISSED. No money moves: an admin
 *   decides, from the console, whether it was really completed or should be
 *   cancelled and refunded.
 * - PENDING (no nanny took it) or APPROVED (a nanny took it, never paid) and
 *   past its end time → CANCELLED, with what it held in Care Points and
 *   package hours handed back. Not at its start: she can still pay while
 *   there is time left in the slot. An APPROVED one mid-checkout is left for the
 *   next pass, so a card is never charged for a booking that was just expired.
 *
 * PENDING_CONFIRMATION is left alone: those legacy rows were paid up front.
 *
 * There is no background worker on Vercel, so this runs lazily, before any
 * booking read that would show a lapsed booking as still live. It is throttled
 * per instance and every write is guarded on the status as read, so instances
 * running it at the same time cannot double-apply anything.
 */

const MIN_INTERVAL_MS = 30_000;

export const EXPIRED_UNCLAIMED_REASON = 'Expired: no nanny was found before the booking ended.';
export const EXPIRED_UNPAID_REASON = 'Expired: the booking was not paid before it ended.';

let lastRunAt = 0;
let running: Promise<void> | null = null;

/** Run the sweep unless it ran on this instance in the last 30 s. Never throws. */
export async function settleLapsedBookings(now: Date = new Date()): Promise<void> {
  if (running) return running;
  if (now.getTime() - lastRunAt < MIN_INTERVAL_MS) return;
  lastRunAt = now.getTime();
  running = sweep(now)
    .catch((err: unknown) => {
      // A read must never fail because the sweep did; the next pass retries.
      console.error('[bookings] lapse sweep failed', { err });
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** Test hook: forget the throttle so the next call sweeps. */
export function resetLapseSweepThrottle(): void {
  lastRunAt = 0;
  running = null;
}

async function sweep(now: Date): Promise<void> {
  await prisma.booking.updateMany({
    where: { deletedAt: null, status: BookingStatus.CONFIRMED, endTime: { lt: now } },
    data: { status: BookingStatus.MISSED },
  });

  const unfilled = await prisma.booking.findMany({
    where: {
      deletedAt: null,
      status: { in: [BookingStatus.PENDING, BookingStatus.APPROVED] },
      endTime: { lt: now },
    },
    include: bookingInclude,
  });

  for (const booking of unfilled) {
    try {
      await expireUnfilled(booking, now);
    } catch (err) {
      console.error('[bookings] failed to expire lapsed booking', { bookingId: booking.id, err });
    }
  }
}

async function expireUnfilled(booking: BookingWithRelations, now: Date): Promise<void> {
  if (booking.status === BookingStatus.APPROVED && (await bookingPaymentInProgress(booking.id))) {
    return;
  }

  await returnUnpaidCredits(booking);

  await prisma.booking.updateMany({
    where: { id: booking.id, status: booking.status, deletedAt: null },
    data: {
      status: BookingStatus.CANCELLED,
      cancellationReason:
        booking.status === BookingStatus.PENDING ? EXPIRED_UNCLAIMED_REASON : EXPIRED_UNPAID_REASON,
      cancelledAt: now,
    },
  });
}
