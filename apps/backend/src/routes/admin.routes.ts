import { Router, type NextFunction, type Request, type Response } from 'express';

import {
  AdminBookingCandidateQuerySchema,
  type AdminBookingCandidateQuery,
  AdminBookingListQuerySchema,
  type AdminBookingListQuery,
  AdminEditBookingSchema,
  AdminEditBookingCommitSchema,
  AdminRefundBookingSchema,
  AdminCommunityPostListQuerySchema,
  type AdminCommunityPostListQuery,
  AdminIdReviewListQuerySchema,
  type AdminIdReviewListQuery,
  AdminMotherListQuerySchema,
  type AdminMotherListQuery,
  AdminNannyListQuerySchema,
  type AdminNannyListQuery,
  AdminPackagePurchaseListQuerySchema,
  type AdminPackagePurchaseListQuery,
  CreateAdminSchema,
  CreateAppReleaseSchema,
  CreateCameraSchema,
  CreateCampaignSchema,
  CreateCertificationSchema,
  CreateOfficialPostSchema,
  CreatePackageSchema,
  CreateDurationRuleSchema,
  CreatePromoCodeSchema,
  CreateServiceAreaSchema,
  ServiceAreaSettingsSchema,
  CreateSkillSchema,
  BulkGrantPointsSchema,
  GrantPointsSchema,
  PricePreviewSchema,
  RewardHistoryQuerySchema,
  RewardWalletListQuerySchema,
  type RewardWalletListQuery,
  RejectAdminBookingSchema,
  RejectNannySchema,
  RejectPostSchema,
  SetBookingStatusSchema,
  AdminUpsertNannyAddressSchema,
  AssignNannyCameraSchema,
  AssignBookingNannySchema,
  SetNannySkillsSchema,
  UpdateAdminMotherSchema,
  UpdateAdminNannySchema,
  UpdateAdminUserSchema,
  UpdateBookingTimesSchema,
  UpdateCameraSchema,
  UpdateDurationRuleSchema,
  UpdatePlatformConfigSchema,
  UpdatePromoCodeSchema,
  UpdateCampaignSchema,
  UpdateAppReleaseSchema,
  UpdateCertificationSchema,
  UpdateOfficialPostSchema,
  UpdatePackageSchema,
  UpdateRewardConfigSchema,
  UpdateServiceAreaSchema,
  UpdateSkillSchema,
  UpdateSupportContactSchema,
  SupportFaqSchema,
  LegalDocumentKeySchema,
  UpdateLegalDocumentSchema,
  MotherPickerQuerySchema,
  type MotherPickerQuery,
  GroupRulesPreviewInputSchema,
  UserGroupInputSchema,
  UserGroupUpdateSchema,
  UserGroupMembersSchema,
  AdminSurveyListQuerySchema,
  type AdminSurveyListQuery,
  SurveyDraftSchema,
  SurveyTargetSchema,
  SurveyResendSchema,
  AdminSurveyRecipientListQuerySchema,
  type AdminSurveyRecipientListQuery,
  SurveyTextAnswerQuerySchema,
  type SurveyTextAnswerQuery,
  NotificationAudiencePreviewInputSchema,
  NotificationTemplateInputSchema,
} from '@nanny-app/shared';

import { ok, okPaged } from '@backend/lib/api-response';
import { errors } from '@backend/lib/errors';
import { routeIdParam } from '@backend/lib/route-param';
import {
  requireAdmin,
  requireSectionAccess,
  requireSuperuser,
} from '@backend/middleware/admin.middleware';
import { requireFreshAuth } from '@backend/middleware/auth.middleware';
import { validateBody, validateQuery } from '@backend/middleware/validate.middleware';
import { settleLapsedBookingsFirst } from '@backend/middleware/settle-lapsed-bookings.middleware';
import {
  approveBooking,
  getAdminBooking,
  listAdminBookings,
  rejectBooking,
  setBookingStatus,
  updateBookingTimes,
} from '@backend/services/admin-booking.service';
import { listAdminBookingMessages } from '@backend/services/booking-chat.service';
import {
  assignBookingNanny,
  listBookingCandidates,
} from '@backend/services/admin-booking-assign.service';
import {
  applyBookingEdit,
  getBookingEditContext,
  previewBookingEdit,
  refundBooking,
} from '@backend/services/admin-booking-edit.service';
import {
  approveNanny,
  getAdminNanny,
  invalidateNannyId,
  listAdminNannies,
  rejectNanny,
  setNannySkills,
  updateAdminNanny,
  updateAdminNannyAddress,
} from '@backend/services/admin-nanny.service';
import { listIdReviews } from '@backend/services/admin-id-review.service';
import {
  approvePost,
  listCommunityPosts,
  rejectPost,
} from '@backend/services/admin-community.service';
import {
  createOfficialPost,
  deleteOfficialPost,
  updateOfficialPost,
} from '@backend/services/admin-official-post.service';
import {
  getPackagePurchaseDetail,
  listPackagePurchases,
} from '@backend/services/admin-package-purchase.service';
import {
  approveMother,
  createAdminUser,
  deleteAdminUser,
  getAdminMother,
  getAdminProfile,
  invalidateMotherId,
  listAdminMotherAddresses,
  listAdminMothers,
  listAdminUsers,
  rejectMother,
  updateAdminMother,
  updateAdminUser,
} from '@backend/services/admin-user.service';
import {
  getPlatformConfig,
  updatePlatformConfig,
} from '@backend/services/app-settings.service';
import {
  createDurationRule,
  deleteDurationRule,
  listDurationRules,
  updateDurationRule,
} from '@backend/services/duration-rule.service';
import { previewBreakdown } from '@backend/services/pricing-config.service';
import {
  assignNannyCamera,
  createCamera,
  deleteCamera,
  listCameras,
  listNannyOptions,
  updateCamera,
} from '@backend/services/camera.service';
import {
  createPromoCode,
  deletePromoCode,
  listPromoCodes,
  updatePromoCode,
} from '@backend/services/promo-code.service';
import {
  addUserGroupMembers,
  createUserGroup,
  deleteUserGroup,
  getUserGroup,
  listUserGroups,
  previewGroupRules,
  removeUserGroupMembers,
  updateUserGroup,
} from '@backend/services/admin-group.service';
import {
  createCampaign,
  deleteCampaign,
  listCampaigns,
  updateCampaign,
} from '@backend/services/campaign.service';
import {
  createServiceArea,
  deleteServiceArea,
  listMotherPins,
  getServiceAreaSettings,
  listServiceAreas,
  updateServiceArea,
  updateServiceAreaSettings,
} from '@backend/services/service-area.service';
import {
  createNotificationTemplate,
  deleteNotificationTemplate,
  getNotificationTemplate,
  listNotificationTemplates,
  listTemplateBroadcasts,
  previewNotificationAudience,
  updateNotificationTemplate,
} from '@backend/services/admin-notification-template.service';
import { publishNotificationTemplate } from '@backend/services/notification-broadcast.service';
import {
  addSurveyRecipients,
  closeSurvey,
  createSurveyDraft,
  deleteSurveyDraft,
  duplicateSurvey,
  getAdminSurvey,
  listAdminSurveys,
  publishSurvey,
  resendSurvey,
  updateSurveyDraft,
} from '@backend/services/admin-survey.service';
import {
  getSurveyRecipientAnswers,
  getSurveyResults,
  listSurveyRecipients,
  listSurveyTextAnswers,
} from '@backend/services/admin-survey-results.service';
import { listMotherPicker } from '@backend/services/mother-picker.service';
import { lookupServiceArea } from '@backend/services/service-area-lookup.service';
import {
  createSkill,
  deleteSkill,
  listSkills,
  updateSkill,
} from '@backend/services/skill.service';
import {
  createAppRelease,
  deleteAppRelease,
  listAppReleases,
  updateAppRelease,
} from '@backend/services/app-release.service';
import {
  createCertification,
  deleteCertification,
  listCertifications,
  updateCertification,
} from '@backend/services/certification.service';
import {
  createPackage,
  deletePackage,
  listPackages,
  updatePackage,
} from '@backend/services/package.service';
import {
  getRewardConfig,
  getWalletHistory,
  getWalletSummary,
  bulkGrantPoints,
  grantPoints,
  listWallets,
  updateRewardConfig,
} from '@backend/services/reward.service';
import {
  getSupportContact,
  updateSupportContact,
} from '@backend/services/support-contact.service';
import { getSupportFaq, updateSupportFaq } from '@backend/services/support-faq.service';
import {
  getLegalDocuments,
  updateLegalDocument,
} from '@backend/services/legal-document.service';

export const adminRouter = Router();

// Every admin endpoint is gated here: authenticated → holds a console role →
// holds the privilege its route declares in `lib/admin-permissions.ts`. That
// last check is deny-by-default, so a route added without a declared privilege
// is unreachable rather than open.
adminRouter.use(requireFreshAuth, requireAdmin, requireSectionAccess);
adminRouter.use('/bookings', settleLapsedBookingsFirst);

// ── Current admin (role drives UI visibility) ─────────────────

adminRouter.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.firebaseUser) throw errors.unauthorized();
    res.json(ok(await getAdminProfile(req.firebaseUser.uid)));
  } catch (err) {
    next(err);
  }
});

// ── Bookings ───────────────────────────────────────────────────

adminRouter.get(
  '/bookings',
  validateQuery(AdminBookingListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, ...query } = res.locals['validatedQuery'] as AdminBookingListQuery;
      const { bookings, meta } = await listAdminBookings(status, query);
      res.json(okPaged(bookings, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/bookings/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getAdminBooking(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/bookings/:id/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listAdminBookingMessages(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/bookings/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(ok(await approveBooking(routeIdParam(req.params.id), req.firebaseUser.uid)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/reject',
  validateBody(RejectAdminBookingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await rejectBooking(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/bookings/:id/status',
  validateBody(SetBookingStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await setBookingStatus(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/bookings/:id/times',
  validateBody(UpdateBookingTimesSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await updateBookingTimes(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

// ── Nanny assignment (unclaimed request, or swap on a paid booking) ──

adminRouter.get(
  '/bookings/:id/candidates',
  validateQuery(AdminBookingCandidateQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = res.locals['validatedQuery'] as AdminBookingCandidateQuery;
      res.json(ok(await listBookingCandidates(routeIdParam(req.params.id), query)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/bookings/:id/nanny',
  validateBody(AssignBookingNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await assignBookingNanny(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

// ── Full booking editor (edit inputs → re-price → settle money) ──

adminRouter.get('/bookings/:id/edit/context', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getBookingEditContext(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/bookings/:id/edit/preview',
  validateBody(AdminEditBookingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await previewBookingEdit(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/edit',
  validateBody(AdminEditBookingCommitSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await applyBookingEdit(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/refund',
  validateBody(AdminRefundBookingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await refundBooking(routeIdParam(req.params.id), req.firebaseUser.uid, req.body)),
      );
    } catch (err) {
      next(err);
    }
  },
);

// ── Nanny review queue (new nanny registrations / KYC) ────────

adminRouter.get(
  '/nannies',
  validateQuery(AdminNannyListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, ...query } = res.locals['validatedQuery'] as AdminNannyListQuery;
      const { nannies, meta } = await listAdminNannies(status, query);
      res.json(okPaged(nannies, meta));
    } catch (err) {
      next(err);
    }
  },
);

// Literal detail route registered before the parameterised action routes below.
adminRouter.get('/nannies/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getAdminNanny(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/nannies/:id',
  validateBody(UpdateAdminNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateAdminNanny(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/nannies/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await approveNanny(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/nannies/:id/reject',
  validateBody(RejectNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await rejectNanny(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/nannies/:id/invalidate-id',
  validateBody(RejectNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await invalidateNannyId(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.put(
  '/nannies/:id/skills',
  validateBody(SetNannySkillsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await setNannySkills(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /admin/nannies/:id/address — rewrites her single address (or creates it
 * for an account that registered without coordinates). The only writer of a
 * nanny's location after registration; the app shows it read-only.
 */
adminRouter.put(
  '/nannies/:id/address',
  validateBody(AdminUpsertNannyAddressSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateAdminNannyAddress(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.put(
  '/nannies/:id/camera',
  validateBody(AssignNannyCameraSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await assignNannyCamera(routeIdParam(req.params.id), req.body.cameraId)));
    } catch (err) {
      next(err);
    }
  },
);

// ── Mothers directory (parent accounts: list, detail, edit + ID review) ────

adminRouter.get(
  '/mothers',
  validateQuery(AdminMotherListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, ...query } = res.locals['validatedQuery'] as AdminMotherListQuery;
      const { mothers, meta } = await listAdminMothers(status, query);
      res.json(okPaged(mothers, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/mothers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getAdminMother(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

/** GET /admin/mothers/:id/addresses — her address book, default first. Read-only. */
adminRouter.get(
  '/mothers/:id/addresses',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await listAdminMotherAddresses(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/mothers/:id',
  validateBody(UpdateAdminMotherSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateAdminMother(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/mothers/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await approveMother(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/mothers/:id/reject',
  validateBody(RejectNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await rejectMother(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/mothers/:id/invalidate-id',
  validateBody(RejectNannySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await invalidateMotherId(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

// ── Parent ID review queue ─────────────────────────────────────

adminRouter.get(
  '/id-reviews',
  validateQuery(AdminIdReviewListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const query = res.locals['validatedQuery'] as AdminIdReviewListQuery;
      const { reviews, meta } = await listIdReviews(query);
      res.json(okPaged(reviews, meta));
    } catch (err) {
      next(err);
    }
  },
);

// ── Community moderation (every post type) ─────────────────────

adminRouter.get(
  '/community/posts',
  validateQuery(AdminCommunityPostListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const query = res.locals['validatedQuery'] as AdminCommunityPostListQuery;
      const { posts, meta } = await listCommunityPosts(query);
      res.json(okPaged(posts, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/community/posts/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(ok(await approvePost(routeIdParam(req.params.id), req.firebaseUser.uid)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/community/posts/:id/reject',
  validateBody(RejectPostSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      res.json(
        ok(await rejectPost(routeIdParam(req.params.id), req.body, req.firebaseUser.uid)),
      );
    } catch (err) {
      next(err);
    }
  },
);

// ── Official posts (events, Q&A, listings) ─────────────────────

adminRouter.post(
  '/community/official-posts',
  validateBody(CreateOfficialPostSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      const post = await createOfficialPost(req.body, req.firebaseUser.uid);
      res.status(201).json(ok(post));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/community/official-posts/:id',
  validateBody(UpdateOfficialPostSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateOfficialPost(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/community/official-posts/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await deleteOfficialPost(routeIdParam(req.params.id));
      res.json(ok({ deleted: true }));
    } catch (err) {
      next(err);
    }
  },
);

// ── Admin accounts (superuser only) ────────────────────────────

adminRouter.get(
  '/admins',
  requireSuperuser,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await listAdminUsers()));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/admins',
  requireSuperuser,
  validateBody(CreateAdminSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createAdminUser(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/admins/:id',
  requireSuperuser,
  validateBody(UpdateAdminUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateAdminUser(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/admins/:id',
  requireSuperuser,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.adminUser) throw errors.unauthorized();
      await deleteAdminUser(routeIdParam(req.params.id), req.adminUser.id);
      res.json(ok({ success: true }));
    } catch (err) {
      next(err);
    }
  },
);

// ── Promo codes ────────────────────────────────────────────────

adminRouter.get('/promo-codes', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listPromoCodes()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/promo-codes',
  validateBody(CreatePromoCodeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createPromoCode(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/promo-codes/:id',
  validateBody(UpdatePromoCodeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updatePromoCode(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/promo-codes/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deletePromoCode(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── Campaigns (Home-screen promo carousel) ─────────────────────

adminRouter.get('/campaigns', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listCampaigns()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/campaigns',
  validateBody(CreateCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createCampaign(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/campaigns/:id',
  validateBody(UpdateCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateCampaign(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/campaigns/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await deleteCampaign(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

// ── User groups (audiences for surveys and notifications) ──────

adminRouter.get('/groups', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listUserGroups()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/groups',
  validateBody(UserGroupInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.adminUser) throw errors.unauthorized();
      res.status(201).json(ok(await createUserGroup(req.adminUser.id, req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/groups/rules-preview',
  validateBody(GroupRulesPreviewInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await previewGroupRules(req.body.rules)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/groups/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getUserGroup(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/groups/:id',
  validateBody(UserGroupUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateUserGroup(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/groups/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteUserGroup(routeIdParam(req.params.id));
    res.json(ok(null));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/groups/:id/members',
  validateBody(UserGroupMembersSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await addUserGroupMembers(routeIdParam(req.params.id), req.body.userIds)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/groups/:id/members',
  validateBody(UserGroupMembersSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await removeUserGroupMembers(routeIdParam(req.params.id), req.body.userIds)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/mother-picker',
  validateQuery(MotherPickerQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { rows, meta } = await listMotherPicker(res.locals['validatedQuery'] as MotherPickerQuery);
      res.json(okPaged(rows, meta));
    } catch (err) {
      next(err);
    }
  },
);

// ── Surveys ────────────────────────────────────────────────────

adminRouter.get(
  '/surveys',
  validateQuery(AdminSurveyListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { surveys, meta } = await listAdminSurveys(res.locals['validatedQuery'] as AdminSurveyListQuery);
      res.json(okPaged(surveys, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/surveys',
  validateBody(SurveyDraftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.adminUser) throw errors.unauthorized();
      res.status(201).json(ok(await createSurveyDraft(req.adminUser.id, req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/surveys/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getAdminSurvey(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/surveys/:id',
  validateBody(SurveyDraftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateSurveyDraft(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/surveys/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteSurveyDraft(routeIdParam(req.params.id));
    res.json(ok(null));
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/surveys/:id/duplicate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.adminUser) throw errors.unauthorized();
    res.status(201).json(ok(await duplicateSurvey(req.adminUser.id, routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/surveys/:id/publish',
  validateBody(SurveyTargetSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await publishSurvey(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/surveys/:id/recipients',
  validateBody(SurveyTargetSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await addSurveyRecipients(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/surveys/:id/resend',
  validateBody(SurveyResendSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await resendSurvey(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post('/surveys/:id/close', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await closeSurvey(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/surveys/:id/results', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getSurveyResults(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/surveys/:id/text-answers',
  validateQuery(SurveyTextAnswerQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { answers, meta } = await listSurveyTextAnswers(
        routeIdParam(req.params.id),
        res.locals['validatedQuery'] as SurveyTextAnswerQuery,
      );
      res.json(okPaged(answers, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/surveys/:id/recipients',
  validateQuery(AdminSurveyRecipientListQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { recipients, meta } = await listSurveyRecipients(
        routeIdParam(req.params.id),
        res.locals['validatedQuery'] as AdminSurveyRecipientListQuery,
      );
      res.json(okPaged(recipients, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/surveys/:id/recipients/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getSurveyRecipientAnswers(routeIdParam(req.params.id), routeIdParam(req.params.userId))));
  } catch (err) {
    next(err);
  }
});

// ── Notification center (admin announcements to mothers) ───────

adminRouter.get('/notification-templates', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listNotificationTemplates()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/notification-templates',
  validateBody(NotificationTemplateInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.adminUser) throw errors.unauthorized();
      res.status(201).json(ok(await createNotificationTemplate(req.adminUser.id, req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/notification-templates/audience-preview',
  validateBody(NotificationAudiencePreviewInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await previewNotificationAudience(req.body.audience)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/notification-templates/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getNotificationTemplate(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/notification-templates/:id',
  validateBody(NotificationTemplateInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateNotificationTemplate(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/notification-templates/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteNotificationTemplate(routeIdParam(req.params.id));
    res.json(ok(null));
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/notification-templates/:id/broadcasts',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await listTemplateBroadcasts(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/notification-templates/:id/publish',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.adminUser) throw errors.unauthorized();
      res.status(201).json(ok(await publishNotificationTemplate(routeIdParam(req.params.id), req.adminUser.id)));
    } catch (err) {
      next(err);
    }
  },
);

// ── Skills (nanny specialty catalog) ───────────────────────────

adminRouter.get('/skills', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listSkills()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/skills',
  validateBody(CreateSkillSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createSkill(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/skills/:id',
  validateBody(UpdateSkillSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateSkill(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/skills/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deleteSkill(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── Service areas (where mothers can book) ─────────────────────

adminRouter.get('/service-areas', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listServiceAreas()));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/service-areas/mother-pins', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listMotherPins()));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/service-areas/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getServiceAreaSettings()));
  } catch (err) {
    next(err);
  }
});

adminRouter.put(
  '/service-areas/settings',
  validateBody(ServiceAreaSettingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateServiceAreaSettings(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/service-areas/lookup', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q === '' || q.length > 100) throw errors.badRequest('Type an area name to look up.');
    res.json(ok(await lookupServiceArea(q)));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/service-areas',
  validateBody(CreateServiceAreaSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createServiceArea(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/service-areas/:id',
  validateBody(UpdateServiceAreaSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateServiceArea(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/service-areas/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteServiceArea(routeIdParam(req.params.id));
    res.json(ok(null));
  } catch (err) {
    next(err);
  }
});

// ── Certifications (nanny credential catalog) ──────────────────

adminRouter.get('/certifications', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listCertifications()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/certifications',
  validateBody(CreateCertificationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createCertification(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/certifications/:id',
  validateBody(UpdateCertificationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateCertification(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/certifications/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deleteCertification(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── App releases (force update) ────────────────────────────────

adminRouter.get('/app-releases', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listAppReleases()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/app-releases',
  validateBody(CreateAppReleaseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createAppRelease(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/app-releases/:id',
  validateBody(UpdateAppReleaseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateAppRelease(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete('/app-releases/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await deleteAppRelease(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});

// ── Packages (purchasable hour bundles, EGP) ───────────────────

adminRouter.get('/packages', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listPackages()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/packages',
  validateBody(CreatePackageSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createPackage(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/packages/:id',
  validateBody(UpdatePackageSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updatePackage(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/packages/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deletePackage(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── Cameras ────────────────────────────────────────────────────

// Registered before the parameterised routes so the literal path wins.
adminRouter.get(
  '/cameras/nanny-options',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await listNannyOptions()));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/cameras', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listCameras()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/cameras',
  validateBody(CreateCameraSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createCamera(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/cameras/:id',
  validateBody(UpdateCameraSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateCamera(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/cameras/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deleteCamera(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── Platform configuration ─────────────────────────────────────

adminRouter.get('/config', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getPlatformConfig()));
  } catch (err) {
    next(err);
  }
});

adminRouter.put(
  '/config',
  validateBody(UpdatePlatformConfigSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updatePlatformConfig(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/support-contact', async (_req, res, next) => {
  try {
    res.json(ok(await getSupportContact()));
  } catch (err) {
    next(err);
  }
});

adminRouter.put(
  '/support-contact',
  validateBody(UpdateSupportContactSchema),
  async (req, res, next) => {
    try {
      res.json(ok(await updateSupportContact(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/support-faq', async (_req, res, next) => {
  try {
    res.json(ok(await getSupportFaq()));
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/support-faq', validateBody(SupportFaqSchema), async (req, res, next) => {
  try {
    res.json(ok(await updateSupportFaq(req.body)));
  } catch (err) {
    next(err);
  }
});

// ── Legal documents (Terms of Service, Privacy Policy) ─────────

adminRouter.get('/legal-documents', async (_req, res, next) => {
  try {
    res.json(ok(await getLegalDocuments()));
  } catch (err) {
    next(err);
  }
});

adminRouter.put(
  '/legal-documents/:key',
  validateBody(UpdateLegalDocumentSchema),
  async (req, res, next) => {
    try {
      const key = LegalDocumentKeySchema.safeParse(req.params.key);
      if (!key.success) throw errors.notFound('No such document.');
      res.json(ok(await updateLegalDocument(key.data, req.body)));
    } catch (err) {
      next(err);
    }
  },
);

// ── Duration multiplier rules ──────────────────────────────────

adminRouter.get('/duration-rules', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await listDurationRules()));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/duration-rules',
  validateBody(CreateDurationRuleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await createDurationRule(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/duration-rules/:id',
  validateBody(UpdateDurationRuleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateDurationRule(routeIdParam(req.params.id), req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/duration-rules/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await deleteDurationRule(routeIdParam(req.params.id))));
    } catch (err) {
      next(err);
    }
  },
);

// ── Pricing calculator (authoritative preview for the admin UI) ─

adminRouter.post(
  '/pricing/calculate',
  validateBody(PricePreviewSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await previewBreakdown(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

// ── Care Points (rewards) ──────────────────────────────────────

adminRouter.get(
  '/rewards/config',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await getRewardConfig()));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.put(
  '/rewards/config',
  validateBody(UpdateRewardConfigSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await updateRewardConfig(req.body)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/rewards/wallets',
  validateQuery(RewardWalletListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const query = res.locals['validatedQuery'] as RewardWalletListQuery;
      const { wallets, meta } = await listWallets(query);
      res.json(okPaged(wallets, meta));
    } catch (err) {
      next(err);
    }
  },
);

// Registered before '/rewards/wallets/:userId' — the extra segment makes it
// distinct, but keep the more specific path first for clarity.
adminRouter.get(
  '/rewards/wallets/:userId/history',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = RewardHistoryQuerySchema.parse(req.query);
      const result = await getWalletHistory(routeIdParam(req.params.userId), query);
      res.json({ data: result.entries, error: null, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/rewards/wallets/:userId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await getWalletSummary(routeIdParam(req.params.userId))));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/rewards/wallets/:userId/grant',
  validateBody(GrantPointsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      const admin = await getAdminProfile(req.firebaseUser.uid);
      res.json(
        ok(
          await grantPoints({
            userId: routeIdParam(req.params.userId),
            points: req.body.points,
            reason: req.body.reason,
            adminId: admin.id,
          }),
        ),
      );
    } catch (err) {
      next(err);
    }
  },
);

// Registered before '/rewards/bulk-grant' for clarity, as with the history route.
adminRouter.post(
  '/rewards/bulk-grant/audience-preview',
  validateBody(NotificationAudiencePreviewInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await previewNotificationAudience(req.body.audience)));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/rewards/bulk-grant',
  validateBody(BulkGrantPointsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.firebaseUser) throw errors.unauthorized();
      const admin = await getAdminProfile(req.firebaseUser.uid);
      res.json(ok(await bulkGrantPoints({ ...req.body, adminId: admin.id })));
    } catch (err) {
      next(err);
    }
  },
);

// ── Package purchases (parent hour bundles — read-only) ────────
adminRouter.get(
  '/package-purchases',
  validateQuery(AdminPackagePurchaseListQuerySchema),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const query = res.locals['validatedQuery'] as AdminPackagePurchaseListQuery;
      const { purchases, meta } = await listPackagePurchases(query);
      res.json(okPaged(purchases, meta));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/package-purchases/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await getPackagePurchaseDetail(routeIdParam(req.params.id))));
  } catch (err) {
    next(err);
  }
});
