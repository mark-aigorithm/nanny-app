import { BookingStatus } from '@nanny-app/shared';

jest.mock('@backend/db/prisma', () => ({
  prisma: {
    booking: { updateMany: jest.fn(), findMany: jest.fn() },
  },
}));

jest.mock('@backend/services/booking.service', () => ({
  bookingInclude: {},
  returnUnpaidCredits: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@backend/services/paymob.service', () => ({
  bookingPaymentInProgress: jest.fn().mockResolvedValue(false),
}));

import { prisma } from '@backend/db/prisma';
import {
  EXPIRED_UNCLAIMED_REASON,
  EXPIRED_UNPAID_REASON,
  resetLapseSweepThrottle,
  settleLapsedBookings,
} from '@backend/services/booking-lapse.service';
import { returnUnpaidCredits } from '@backend/services/booking.service';
import { bookingPaymentInProgress } from '@backend/services/paymob.service';

const mockPrisma = prisma as unknown as {
  booking: { updateMany: jest.Mock; findMany: jest.Mock };
};
const mockReturnCredits = returnUnpaidCredits as jest.Mock;
const mockPaying = bookingPaymentInProgress as jest.Mock;

const NOW = new Date('2026-12-02T12:00:00Z');

beforeEach(() => {
  jest.clearAllMocks();
  resetLapseSweepThrottle();
  mockPrisma.booking.updateMany.mockResolvedValue({ count: 1 });
  mockPrisma.booking.findMany.mockResolvedValue([]);
  mockPaying.mockResolvedValue(false);
});

describe('settleLapsedBookings', () => {
  it('marks paid bookings whose end time has passed as MISSED', async () => {
    await settleLapsedBookings(NOW);

    expect(mockPrisma.booking.updateMany).toHaveBeenCalledWith({
      where: { deletedAt: null, status: BookingStatus.CONFIRMED, endTime: { lt: NOW } },
      data: { status: BookingStatus.MISSED },
    });
  });

  it('looks for unclaimed and unpaid bookings whose start time has passed, never legacy prepaid ones', async () => {
    await settleLapsedBookings(NOW);

    expect(mockPrisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          status: { in: [BookingStatus.PENDING, BookingStatus.APPROVED] },
          startTime: { lt: NOW },
        },
      }),
    );
  });

  it('cancels an unclaimed request with its reason, after handing its credits back', async () => {
    const booking = { id: 7, status: BookingStatus.PENDING };
    mockPrisma.booking.findMany.mockResolvedValue([booking]);

    await settleLapsedBookings(NOW);

    expect(mockReturnCredits).toHaveBeenCalledWith(booking);
    expect(mockPrisma.booking.updateMany).toHaveBeenLastCalledWith({
      where: { id: 7, status: BookingStatus.PENDING, deletedAt: null },
      data: {
        status: BookingStatus.CANCELLED,
        cancellationReason: EXPIRED_UNCLAIMED_REASON,
        cancelledAt: NOW,
      },
    });
    expect(mockReturnCredits.mock.invocationCallOrder[0]).toBeLessThan(
      mockPrisma.booking.updateMany.mock.invocationCallOrder[1]!,
    );
  });

  it('cancels an unpaid approved booking with the unpaid reason', async () => {
    mockPrisma.booking.findMany.mockResolvedValue([{ id: 8, status: BookingStatus.APPROVED }]);

    await settleLapsedBookings(NOW);

    expect(mockPrisma.booking.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 8, status: BookingStatus.APPROVED, deletedAt: null },
        data: expect.objectContaining({ cancellationReason: EXPIRED_UNPAID_REASON }),
      }),
    );
  });

  it('leaves an approved booking alone while its payment is in progress', async () => {
    mockPrisma.booking.findMany.mockResolvedValue([{ id: 9, status: BookingStatus.APPROVED }]);
    mockPaying.mockResolvedValue(true);

    await settleLapsedBookings(NOW);

    expect(mockReturnCredits).not.toHaveBeenCalled();
    expect(mockPrisma.booking.updateMany).toHaveBeenCalledTimes(1); // only the MISSED pass
  });

  it('keeps going when one booking fails to expire', async () => {
    mockPrisma.booking.findMany.mockResolvedValue([
      { id: 1, status: BookingStatus.PENDING },
      { id: 2, status: BookingStatus.PENDING },
    ]);
    mockReturnCredits.mockRejectedValueOnce(new Error('ledger down'));
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await settleLapsedBookings(NOW);

    expect(mockPrisma.booking.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 2 }) }),
    );
    err.mockRestore();
  });

  it('never throws, so a booking read cannot fail because of it', async () => {
    mockPrisma.booking.updateMany.mockRejectedValue(new Error('db down'));
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(settleLapsedBookings(NOW)).resolves.toBeUndefined();
    err.mockRestore();
  });

  it('runs at most once every 30 seconds on an instance', async () => {
    await settleLapsedBookings(NOW);
    await settleLapsedBookings(new Date(NOW.getTime() + 10_000));
    expect(mockPrisma.booking.updateMany).toHaveBeenCalledTimes(1);

    await settleLapsedBookings(new Date(NOW.getTime() + 31_000));
    expect(mockPrisma.booking.updateMany).toHaveBeenCalledTimes(2);
  });
});
