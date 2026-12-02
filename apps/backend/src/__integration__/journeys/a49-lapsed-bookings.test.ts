/**
 * A49 — bookings whose time has passed stop looking live.
 *
 * A booking only leaves CONFIRMED when the nanny checks in, so a visit she
 * never turned up for stayed "upcoming" on the mother's Home screen for weeks.
 * Any booking read now closes such bookings first:
 *
 * - paid (CONFIRMED) and past its end → MISSED, money untouched, for an admin
 *   to settle as COMPLETED, or as CANCELLED, which opens the refund flow;
 * - unclaimed (PENDING) or unpaid (APPROVED) and past its end → CANCELLED,
 *   with a reason she can read.
 *
 * A booking still ahead, or one under way, is left alone.
 */
import request from 'supertest';

import { app } from '@backend/app';
import { prisma } from '@backend/db/prisma';
import {
  EXPIRED_UNCLAIMED_REASON,
  EXPIRED_UNPAID_REASON,
  resetLapseSweepThrottle,
} from '@backend/services/booking-lapse.service';

import { authHeader } from '../../../test/auth';
import { makeBooking, makeMother, makeNanny, makeSuperuser } from '../../../test/factories';

const DAY = 24 * 3_600_000;

function daysFromNow(days: number): Date {
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

async function statusOf(id: number) {
  return prisma.booking.findUniqueOrThrow({
    where: { id },
    select: { status: true, cancellationReason: true, cancelledAt: true },
  });
}

beforeEach(() => {
  // The sweep is throttled per process, and every test here truncates the DB.
  resetLapseSweepThrottle();
});

describe('A49 — lapsed bookings', () => {
  it('marks a paid visit nobody checked in to as missed, and leaves future and running ones alone', async () => {
    const mother = await makeMother();
    const nanny = await makeNanny();
    const missed = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'CONFIRMED',
      date: daysFromNow(-52),
    });
    const ahead = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'CONFIRMED',
      date: daysFromNow(3),
    });
    const running = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'IN_PROGRESS',
      date: daysFromNow(-2),
    });

    const res = await request(app)
      .get('/bookings')
      .query({ status: 'PENDING,APPROVED,CONFIRMED,IN_PROGRESS' })
      .set(...authHeader(mother.token));

    expect(res.status).toBe(200);
    const ids = (res.body.data as { id: number }[]).map((b) => b.id);
    expect(ids).not.toContain(missed.id);
    expect(ids).toEqual(expect.arrayContaining([ahead.id, running.id]));

    expect((await statusOf(missed.id)).status).toBe('MISSED');
    expect((await statusOf(ahead.id)).status).toBe('CONFIRMED');
    expect((await statusOf(running.id)).status).toBe('IN_PROGRESS');
  });

  it('keeps an unpaid booking open while its slot is still running', async () => {
    const mother = await makeMother();
    const nanny = await makeNanny();
    const started = new Date(Date.now() - 3_600_000);
    const booking = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'APPROVED',
      data: { startTime: started, endTime: new Date(started.getTime() + 3 * 3_600_000) },
    });

    const res = await request(app).get(`/bookings/${booking.id}`).set(...authHeader(mother.token));

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
  });

  it('expires an unclaimed request and an unpaid booking whose end has passed', async () => {
    const mother = await makeMother();
    const nanny = await makeNanny();
    const unclaimed = await makeBooking({ motherId: mother.id, date: daysFromNow(-1) });
    const unpaid = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'APPROVED',
      date: daysFromNow(-1),
    });
    const stillOpen = await makeBooking({ motherId: mother.id, date: daysFromNow(2) });

    const res = await request(app).get(`/bookings/${unclaimed.id}`).set(...authHeader(mother.token));

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(res.body.data.cancellationReason).toBe(EXPIRED_UNCLAIMED_REASON);

    const settled = await statusOf(unpaid.id);
    expect(settled.status).toBe('CANCELLED');
    expect(settled.cancellationReason).toBe(EXPIRED_UNPAID_REASON);
    expect(settled.cancelledAt).not.toBeNull();

    expect((await statusOf(stillOpen.id)).status).toBe('PENDING');
  });

  it('lets an admin find a missed visit and cancel it, which opens the refund', async () => {
    const admin = await makeSuperuser();
    const mother = await makeMother();
    const nanny = await makeNanny();
    const booking = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'CONFIRMED',
      date: daysFromNow(-5),
    });

    const list = await request(app)
      .get('/admin/bookings')
      .query({ status: 'MISSED' })
      .set(...authHeader(admin.token));
    expect(list.status).toBe(200);
    expect((list.body.data as { id: number }[]).map((b) => b.id)).toEqual([booking.id]);

    const cancelled = await request(app)
      .patch(`/admin/bookings/${booking.id}/status`)
      .set(...authHeader(admin.token))
      .send({ status: 'CANCELLED' });
    expect(cancelled.status).toBe(200);
    expect((await statusOf(booking.id)).status).toBe('CANCELLED');
  });

  it('refuses MISSED as a status an admin sets by hand', async () => {
    const admin = await makeSuperuser();
    const mother = await makeMother();
    const nanny = await makeNanny();
    const booking = await makeBooking({
      motherId: mother.id,
      nannyProfileId: nanny.nannyProfileId,
      status: 'CONFIRMED',
      date: daysFromNow(3),
    });

    const res = await request(app)
      .patch(`/admin/bookings/${booking.id}/status`)
      .set(...authHeader(admin.token))
      .send({ status: 'MISSED' });

    expect(res.status).toBe(400);
    expect((await statusOf(booking.id)).status).toBe('CONFIRMED');
  });
});
