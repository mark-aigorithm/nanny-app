import { Router, type Request, type Response } from 'express';

import { config } from '@backend/lib/config';
import { ok } from '@backend/lib/api-response';
import { settleLapsedBookingsFirst } from '@backend/middleware/settle-lapsed-bookings.middleware';
import { addressRouter } from './address.routes';
import { adminRouter } from './admin.routes';
import { appVersionRouter } from './app-version.routes';
import { authRouter } from './auth.routes';
import { nannyRouter } from './nanny.routes';
import { bookingRouter } from './booking.routes';
import { childRouter } from './child.routes';
import { campaignRouter } from './campaign.routes';
import { communityRouter } from './community.routes';
import { conversationRouter } from './conversation.routes';
import { deviceRouter } from './device.routes';
import { e2eAuthRouter } from './e2e-auth.routes';
import { legalRouter } from './legal.routes';
import { meRouter } from './me.routes';
import { notificationRouter } from './notification.routes';
import { packageRouter } from './package.routes';
import { paymobRouter } from './paymob.routes';
import { qaRouter } from './qa.routes';
import { cancellationPolicyRouter } from './cancellation-policy.routes';
import { referralRouter } from './referral.routes';
import { resetPasswordPageRouter } from './reset-password-page.routes';
import { rewardRouter } from './reward.routes';
import { supportRouter } from './support.routes';
import { surveyRouter } from './survey.routes';
import { webhookRouter } from './webhook.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json(ok({ status: 'ok' }));
});

apiRouter.use('/webhooks', webhookRouter);
apiRouter.use('/paymob', paymobRouter);
apiRouter.use('/admin', adminRouter);
// Before /auth: the public page the reset email links to (see the router).
apiRouter.use('/auth/action', resetPasswordPageRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/addresses', addressRouter);
apiRouter.use('/app-version', appVersionRouter);
apiRouter.use('/children', childRouter);
apiRouter.use('/nanny', nannyRouter);
apiRouter.use('/bookings', settleLapsedBookingsFirst, bookingRouter);
apiRouter.use('/campaigns', campaignRouter);
apiRouter.use('/community', communityRouter);
apiRouter.use('/conversations', conversationRouter);
apiRouter.use('/devices', deviceRouter);
apiRouter.use('/legal', legalRouter);
apiRouter.use('/me', meRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/packages', packageRouter);
apiRouter.use('/referrals', referralRouter);
apiRouter.use('/rewards', rewardRouter);
apiRouter.use('/support', supportRouter);
apiRouter.use('/surveys', surveyRouter);

// Unauthenticated by design — see qa.routes.ts. Mounted only when the flag is
// on, so an environment that is not running a release test never exposes it.
if (config.qaChecklistEnabled) {
  apiRouter.use('/qa-checklist', qaRouter);
}

// Unauthenticated by design — see cancellation-policy.routes.ts. Mounted only
// while the policy is being decided.
if (config.cancellationPolicyBoardEnabled) {
  apiRouter.use('/cancellation-policy', cancellationPolicyRouter);
}

// Unauthenticated and destructive by design — see e2e-auth.routes.ts. Mounted
// only when the flag is set, and never in production.
if (config.e2eLiveAuthEnabled && config.nodeEnv !== 'production') {
  apiRouter.use('/e2e-auth', e2eAuthRouter);
}
