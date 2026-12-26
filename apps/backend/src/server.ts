import { app } from '@backend/app';
import { config } from '@backend/lib/config';
import { startBookingExtensionExpiryScheduler } from '@backend/services/booking-extension.service';
import { startPaymobReconciliationScheduler } from '@backend/services/paymob.service';

const server = app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`[backend] listening on http://localhost:${config.port} (${config.nodeEnv})`);
  startPaymobReconciliationScheduler();
  startBookingExtensionExpiryScheduler();
});

// ECS stops a task with SIGTERM and kills it 30 s later. Node running as PID 1
// ignores SIGTERM unless something handles it, so finish the requests in flight
// and exit rather than being killed halfway through one.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
  server.closeIdleConnections();
});
