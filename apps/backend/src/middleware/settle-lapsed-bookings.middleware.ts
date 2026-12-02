import type { NextFunction, Request, Response } from 'express';

import { settleLapsedBookings } from '@backend/services/booking-lapse.service';

/**
 * Runs the lapsed-booking sweep before any booking route answers, so a booking
 * whose time has passed is never served as still live (see
 * booking-lapse.service.ts). Mounted on the booking routers rather than called
 * from each read so the services stay single-purpose. The sweep is throttled
 * and never throws, so this costs a request nothing most of the time.
 */
export async function settleLapsedBookingsFirst(
  _req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  await settleLapsedBookings();
  next();
}
