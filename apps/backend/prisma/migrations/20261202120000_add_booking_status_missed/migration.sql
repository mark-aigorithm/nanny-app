-- A paid booking whose end time passed with no check-in. Set by the backend's
-- lapse sweep; an admin settles it as COMPLETED or CANCELLED.
ALTER TYPE "booking_status" ADD VALUE 'MISSED';
