import { z } from 'zod';

import { ApprovalStatusSchema } from './auth';
import {
  AppliedSkillFeeSchema,
  BookingStatusSchema,
  NannyBookingDecisionSchema,
  PaginationMetaSchema,
  wallClockField,
} from './booking';
import { AddressInputSchema, AddressSchema, BookingAddressSchema } from './address';
import { PublicCertificationSchema } from './certification';
import { BookingChildSchema } from './child';
import {
  CommunityPostTypeSchema,
  CommunityTagSchema,
  PostModerationStatusSchema,
} from './community';
import { AvailabilityTypeSchema, IdDocumentTypeSchema, WeeklyScheduleSchema } from './nanny';
import { AdminRoleSchema, OperatorPermissionsSchema } from './operator';
import { AdminNannySkillSchema, PublicSkillSchema, SkillFeeTypeSchema } from './skill';
import { PhoneNumberSchema } from './support';

// Re-export the shared pagination meta so admin consumers can import it alongside
// the admin list/detail schemas.
export { PaginationMetaSchema };
export type { PaginationMeta } from './booking';

// ──────────────────────────────────────────────────────────────
// Admin list pagination (shared by every paginated admin table)
// ──────────────────────────────────────────────────────────────

/** Predefined "records per page" choices offered by the admin table footer. */
export const ADMIN_PAGE_SIZES = [10, 20, 50, 100] as const;
export const ADMIN_DEFAULT_PAGE_SIZE = 20;
/**
 * Hard ceiling on a single page. The UI only offers ADMIN_PAGE_SIZES, but
 * internal aggregate callers (e.g. the dashboard, which sums client-side) may
 * request a larger page — capped here to bound the query.
 */
export const ADMIN_MAX_PAGE_SIZE = 200;

/** Base page/limit query for any paginated admin list endpoint. */
export const AdminListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(ADMIN_MAX_PAGE_SIZE)
    .default(ADMIN_DEFAULT_PAGE_SIZE),
});
export type AdminListQuery = z.infer<typeof AdminListQuerySchema>;

/**
 * Direction of a paginated admin list, by registration date.
 *
 * The Users page shows the same people three ways (Mommies, Nannies, ID Review)
 * and they do not all want the same default: a directory reads newest-first,
 * while the KYC gallery is a work queue where the person waiting longest should
 * be dealt with first. Every list that takes this renders it as a *visible*
 * control, so the difference is something the operator can read and change
 * rather than an unexplained reordering when they switch tabs.
 */
export const AdminSortOrderSchema = z.enum(['newest', 'oldest']);
export type AdminSortOrder = z.infer<typeof AdminSortOrderSchema>;

/** Options for the sort control — the same wording on every list that offers it. */
export const ADMIN_SORT_OPTIONS: { value: AdminSortOrder; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];

/** Translates a sort choice into a `createdAt` order direction. */
export function sortDirection(sort: AdminSortOrder): 'asc' | 'desc' {
  return sort === 'oldest' ? 'asc' : 'desc';
}

/** Page/limit plus an explicit direction, for the lists that expose a sort control. */
export const AdminSortedListQuerySchema = AdminListQuerySchema.extend({
  sort: AdminSortOrderSchema.catch('newest').default('newest'),
});
export type AdminSortedListQuery = z.infer<typeof AdminSortedListQuerySchema>;

/** Direction of a sortable admin table column. */
export const AdminSortDirSchema = z.enum(['asc', 'desc']);
export type AdminSortDir = z.infer<typeof AdminSortDirSchema>;

/**
 * A column sort sent by a sortable console table: the column's key and a
 * direction. Every list that sorts by column takes this pair as its query
 * params, and declares which keys it accepts.
 */
export type AdminColumnSort<K extends string = string> = { sortBy: K; sortDir: AdminSortDir };

/** Columns the Mommies and Nannies directories can be sorted by. */
export const AdminUserSortKeySchema = z.enum(['id', 'name', 'email', 'registered', 'status']);
export type AdminUserSortKey = z.infer<typeof AdminUserSortKeySchema>;

/** Page/limit plus a column sort for the user directories — newest sign-ups first by default. */
export const AdminUserDirectoryQuerySchema = AdminListQuerySchema.extend({
  sortBy: AdminUserSortKeySchema.catch('registered').default('registered'),
  sortDir: AdminSortDirSchema.catch('desc').default('desc'),
});
export type AdminUserDirectoryQuery = z.infer<typeof AdminUserDirectoryQuerySchema>;

// ──────────────────────────────────────────────────────────────
// Promo codes
// ──────────────────────────────────────────────────────────────

export const DiscountTypeSchema = z.enum(['FLAT', 'PERCENTAGE']);
export type DiscountType = z.infer<typeof DiscountTypeSchema>;

export const CreatePromoCodeSchema = z
  .object({
    code: z
      .string()
      .min(3)
      .max(32)
      .regex(/^[A-Z0-9_-]+$/, 'Use uppercase letters, digits, - or _'),
    discountType: DiscountTypeSchema,
    /** Flat amount in EGP, or percentage (0–100] when discountType is PERCENTAGE. */
    value: z.number().positive(),
    /** Total redemptions allowed across all users. Omit for unlimited. */
    maxUsage: z.number().int().positive().optional(),
    /** Redemptions allowed per user. Omit for unlimited. */
    maxUsagePerUser: z.number().int().positive().optional(),
    expiresAt: z.string().datetime().optional(),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.discountType !== 'PERCENTAGE' || v.value <= 100, {
    message: 'Percentage discount cannot exceed 100',
    path: ['value'],
  });
export type CreatePromoCodeInput = z.infer<typeof CreatePromoCodeSchema>;

export const UpdatePromoCodeSchema = z
  .object({
    discountType: DiscountTypeSchema.optional(),
    value: z.number().positive().optional(),
    maxUsage: z.number().int().positive().nullable().optional(),
    maxUsagePerUser: z.number().int().positive().nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.discountType !== 'PERCENTAGE' || v.value === undefined || v.value <= 100, {
    message: 'Percentage discount cannot exceed 100',
    path: ['value'],
  });
export type UpdatePromoCodeInput = z.infer<typeof UpdatePromoCodeSchema>;

export const PromoCodeSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  discountType: DiscountTypeSchema,
  value: z.number(),
  maxUsage: z.number().int().nullable(),
  maxUsagePerUser: z.number().int().nullable(),
  usageCount: z.number().int(),
  expiresAt: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
});
export type PromoCode = z.infer<typeof PromoCodeSchema>;

// ──────────────────────────────────────────────────────────────
// Platform configuration (app_settings key/value pairs)
// ──────────────────────────────────────────────────────────────

export const PlatformConfigSchema = z.object({
  /** Legacy platform service fee — retained for back-compat; superseded by the split. */
  serviceFeePercent: z.number().min(0).max(100),
  /**
   * Base hourly rate (EGP) charged for every booking before any per-skill
   * add-ons or duration adjustments. Bookings no longer use a per-nanny rate —
   * the mother sees this price up front and any nanny who claims the request is
   * paid against it.
   */
  standardHourlyRate: z.number().positive().max(100000),
  /** Nanny's share of each booking total, in percent. */
  nannyPercent: z.number().min(0).max(100),
  /** Platform's share of each booking total, in percent. */
  platformPercent: z.number().min(0).max(100),
  /**
   * How many children one nanny covers at the base rate. Children beyond this
   * are billed `extraChildFeeValue` each, per hour — see resolveExtraChildFee.
   */
  includedChildrenPerBooking: z.number().int().min(1).max(10),
  /**
   * Hard ceiling on children in a single booking, regardless of willingness to
   * pay. One nanny can only mind so many, so the server rejects above this.
   */
  maxChildrenPerBooking: z.number().int().min(1).max(20),
  /** null = extra children are free. FLAT = EGP/hour each; PERCENTAGE = % of base rate. */
  extraChildFeeType: SkillFeeTypeSchema.nullable(),
  /** Charge per extra child per hour, in EGP (FLAT) or percent (PERCENTAGE). */
  extraChildFeeValue: z.number().min(0).max(100000),
  /** Maximum hours a mother can reserve in a single booking. */
  maxBookingHours: z.number().int().min(1).max(24),
  /** Minimum hours a mother can reserve in a single booking. */
  minBookingHours: z.number().int().min(1).max(24),
  /** Minimum lead time (hours) before a booking's start time when reserving. */
  minAdvanceBookingHours: z.number().int().min(0).max(168),
  /** Hours before start time after which cancellation incurs a fee. */
  cancellationWindowHours: z.number().int().min(0).max(168),
  /**
   * Share of the card payment kept when the mother cancels inside the
   * cancellation window. 0 makes a late cancellation free; 100 keeps it all.
   */
  cancellationFeePercent: z.number().int().min(0).max(100),
  /**
   * Radius (km) around the booking's location within which nannies are
   * notified of a new request (and see it in their Requests pool). 0 disables
   * distance filtering — every eligible nanny is notified.
   */
  broadcastRadiusKm: z.number().min(0).max(500),
  /**
   * Whether a request priced with skill add-ons is only offered to nannies who
   * hold every one of them. Off means any nanny is notified, sees the request
   * and can claim it — the parent is still charged the add-on fees.
   */
  skillMatchingEnabled: z.boolean(),
  /**
   * Minutes a booking may sit PENDING (no nanny accepted) before the admin
   * bookings list flags it as a warning (yellow).
   */
  pendingWarningMinutes: z.number().int().min(1).max(10080),
  /**
   * Minutes a booking may sit PENDING before the admin bookings list flags it
   * as critical (red). Must be greater than the warning threshold.
   */
  pendingCriticalMinutes: z.number().int().min(1).max(10080),
  /**
   * Daily booking window, as wall-clock hours in PLATFORM_TIMEZONE. Deliberately
   * NOT refined to `end > start`: `end <= start` is the legal cross-midnight case
   * (8 → 2 means 08:00 to 02:00 the next day) and `end === start` is the legal
   * full-24h case. See `bookingWindowLengthHours`.
   */
  bookingWindowStartHour: z.number().int().min(0).max(23),
  bookingWindowEndHour: z.number().int().min(0).max(23),
  /**
   * Minutes before a confirmed booking's start time when the assigned nanny's
   * phone number is revealed to the parent (and stays visible through the end of
   * the shift). Before this window the number is withheld for privacy. See
   * REVEAL_PHONE_EARLY_MINUTES for the default.
   */
  revealPhoneMinutes: z.number().int().min(0).max(1440),
});
export type PlatformConfig = z.infer<typeof PlatformConfigSchema>;

export const UpdatePlatformConfigSchema = PlatformConfigSchema.partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one setting to update',
  })
  .refine(
    (v) =>
      v.nannyPercent === undefined ||
      v.platformPercent === undefined ||
      Math.round((v.nannyPercent + v.platformPercent) * 100) === 10000,
    {
      message: 'Nanny and platform percentages must add up to 100',
      path: ['nannyPercent'],
    },
  )
  .refine(
    (v) =>
      v.pendingWarningMinutes === undefined ||
      v.pendingCriticalMinutes === undefined ||
      v.pendingWarningMinutes < v.pendingCriticalMinutes,
    {
      message: 'Pending warning threshold must be below the critical threshold',
      path: ['pendingWarningMinutes'],
    },
  )
  .refine(
    (v) =>
      v.extraChildFeeType !== 'PERCENTAGE' ||
      v.extraChildFeeValue === undefined ||
      v.extraChildFeeValue <= 100,
    {
      message: 'Percentage fee cannot exceed 100',
      path: ['extraChildFeeValue'],
    },
  );
// `includedChildrenPerBooking <= maxChildrenPerBooking` cannot be refined here:
// this schema is `.partial()`, so raising the minimum alone would sail past a
// refine that can only see the fields the admin actually sent. It lives in
// `assertCoherentConfig`, where the update is merged over the current config —
// the same reason the min/max booking-hours rule lives there.
export type UpdatePlatformConfigInput = z.infer<typeof UpdatePlatformConfigSchema>;

/** Admin pricing calculator input — previews a full breakdown for a scenario. */
export const PricePreviewSchema = z.object({
  durationHours: z.number().positive().max(24),
  skillIds: z.array(z.number().int()).default([]),
  /** Children on the hypothetical booking — drives the extra-child fee line. */
  childrenCount: z.number().int().min(1).max(20).default(1),
  discountAmount: z.number().min(0).optional(),
});
export type PricePreviewInput = z.infer<typeof PricePreviewSchema>;

// ──────────────────────────────────────────────────────────────
// Bookings (admin booking review queue)
// ──────────────────────────────────────────────────────────────

export const AdminBookingStatusFilterSchema = z.enum([
  'ALL',
  'PENDING',
  'APPROVED',
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
  'MISSED',
]);
export type AdminBookingStatusFilter = z.infer<typeof AdminBookingStatusFilterSchema>;

export const AdminBookingSchema = z.object({
  id: z.number().int(),
  status: z.string(),
  /** Nanny's advisory accept/decline — admin sees "accepted / declined / no response". */
  nannyDecision: NannyBookingDecisionSchema,
  type: z.string(),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  durationHours: z.number(),
  totalAmount: z.number(),
  discountAmount: z.number(),
  promoCode: z.string().nullable(),
  paymentStatus: z.string().nullable(),
  mother: z.object({
    id: z.number().int(),
    name: z.string(),
    phone: z.string().nullable(),
  }),
  nanny: z
    .object({
      id: z.number().int(),
      name: z.string(),
    })
    .nullable(),
  createdAt: z.string(),
});
export type AdminBooking = z.infer<typeof AdminBookingSchema>;

/**
 * Columns the admin Bookings list can be sorted by. `waiting` is how long the
 * request has waited — the reverse of when it was made.
 */
export const AdminBookingSortKeySchema = z.enum([
  'id',
  'mother',
  'nanny',
  'starts',
  'ends',
  'total',
  'promo',
  'status',
  'waiting',
]);
export type AdminBookingSortKey = z.infer<typeof AdminBookingSortKeySchema>;

/**
 * Paginated booking list query (GET /admin/bookings), with a column sort —
 * newest requests (the shortest wait) first by default.
 */
export const AdminBookingListQuerySchema = AdminListQuerySchema.extend({
  status: AdminBookingStatusFilterSchema.catch('ALL').default('ALL'),
  sortBy: AdminBookingSortKeySchema.catch('waiting').default('waiting'),
  sortDir: AdminSortDirSchema.catch('asc').default('asc'),
});
export type AdminBookingListQuery = z.infer<typeof AdminBookingListQuerySchema>;

/** Full payment record for the admin booking detail page. */
export const AdminBookingPaymentSchema = z.object({
  status: z.string(),
  method: z.string().nullable(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  paymobOrderId: z.string().nullable(),
  paymobTransactionId: z.string().nullable(),
  paymobIntentionId: z.string().nullable(),
  failureReason: z.string().nullable(),
  refundedAmount: z.number(),
  refundedAt: z.string().nullable(),
});
export type AdminBookingPayment = z.infer<typeof AdminBookingPaymentSchema>;

/**
 * Everything the admin booking detail page shows (GET /admin/bookings/:id):
 * the list fields plus the full pricing breakdown, payment record, promo/discount,
 * special instructions, lifecycle timestamps, and a future-ready loyalty field.
 */
export const AdminBookingDetailSchema = AdminBookingSchema.extend({
  // Enriched parties.
  mother: z.object({
    id: z.number().int(),
    name: z.string(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
  }),
  nanny: z
    .object({
      id: z.number().int(),
      name: z.string(),
      email: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  // Pricing breakdown snapshot.
  baseRate: z.number(),
  effectiveHourlyRate: z.number(),
  skillAddOns: z.array(AppliedSkillFeeSchema),
  /** Who the booking was for, snapshotted at creation (names included). */
  children: z.array(BookingChildSchema),
  childrenCount: z.number(),
  extraChildren: z.number(),
  extraChildFeePerHour: z.number(),
  /**
   * Where the booking happens, snapshotted at creation. Always the whole
   * address for the console. Null on a booking whose mother had no address.
   */
  address: BookingAddressSchema.nullable(),
  subtotal: z.number(),
  durationMultiplier: z.number(),
  serviceFeePercent: z.number(),
  serviceFeeAmount: z.number(),
  nannyAmount: z.number(),
  platformAmount: z.number(),
  // Applied credits — so the admin editor can seed the current points/package state.
  rewardCreditHours: z.number(),
  packageHoursApplied: z.number(),
  // Full payment record (supersedes the list's flat `paymentStatus`).
  payment: AdminBookingPaymentSchema.nullable(),
  /** Money the mother has paid and kept, across every captured payment (amount − refunded). */
  amountPaid: z.number(),
  /**
   * What an admin can still give back (POST .../refund). After an edit lowered
   * the price: the part of `amountPaid` above the new total. After the booking
   * was cancelled: everything she paid and still has. 0 once settled.
   */
  refundableAmount: z.number(),
  /** Why there is something to refund — null when there isn't. */
  refundKind: z.enum(['OVERPAID', 'CANCELLED']).nullable(),
  /**
   * The refund the policy suggests, which the console pre-fills: the whole
   * amount, less the late-cancellation fee when the mother cancelled inside the
   * window. A starting point for the admin, never a promise to the mother.
   */
  suggestedRefundAmount: z.number(),
  /** The late-cancellation fee % kept in that suggestion, when one applies. */
  refundFeePercent: z.number().nullable(),
  // Notes & lifecycle.
  specialInstructions: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  adminApprovedAt: z.string().nullable(),
  nannyDecidedAt: z.string().nullable(),
  nannyCheckedInAt: z.string().nullable(),
  nannyCheckedOutAt: z.string().nullable(),
  /**
   * The parent's hand-off PIN, so support can read it to a nanny over the
   * phone. Both fields are null unless the PIN is live right now — not yet
   * generated, expired and already used all look the same to the console.
   */
  startPin: z.string().nullable(),
  startPinExpiresAt: z.string().nullable(),
  updatedAt: z.string(),
  /** Loyalty points redeemed against this booking. Not yet implemented — always null for now. */
  pointsRedeemed: z.number().nullable(),
});
export type AdminBookingDetail = z.infer<typeof AdminBookingDetailSchema>;

/** Admin rejects a booking request (→ CANCELLED). Optional operator note. */
export const RejectAdminBookingSchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});
export type RejectAdminBookingInput = z.infer<typeof RejectAdminBookingSchema>;

/**
 * Admin status override (PATCH /admin/bookings/:id/status). The target must be
 * a valid transition from the current status; a COMPLETED booking is locked.
 * REFUNDED is not an admin-settable target (payments own that state).
 */
export const SetBookingStatusSchema = z.object({
  status: BookingStatusSchema.exclude(['REFUNDED', 'MISSED']),
});
export type SetBookingStatusInput = z.infer<typeof SetBookingStatusSchema>;

/**
 * Admin edits a booking's scheduled window (PATCH /admin/bookings/:id/times).
 * The server recomputes duration and the price breakdown from the new window.
 *
 * Wall-clock in PLATFORM_TIMEZONE, same contract as CreateBookingSchema — the
 * admin's browser timezone must not decide what a booking time means.
 */
export const UpdateBookingTimesSchema = z.object({
  startTime: wallClockField('startTime'),
  endTime: wallClockField('endTime'),
});
export type UpdateBookingTimesInput = z.infer<typeof UpdateBookingTimesSchema>;

/**
 * Admin puts a nanny on a booking, or swaps the one it has
 * (PATCH /admin/bookings/:id/nanny). On a PENDING request this also approves
 * it — the same step a nanny's own claim performs.
 */
export const AssignBookingNannySchema = z.object({
  nannyProfileId: z.number().int().positive(),
});
export type AssignBookingNannyInput = z.infer<typeof AssignBookingNannySchema>;

/** Search for the nanny picker (GET /admin/bookings/:id/candidates). */
export const AdminBookingCandidateQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((s) => (s ? s : undefined)),
  limit: z.coerce.number().int().positive().max(50).default(20),
});
export type AdminBookingCandidateQuery = z.infer<typeof AdminBookingCandidateQuerySchema>;

/**
 * One row of the nanny picker: an approved nanny plus the verdicts an admin
 * needs before choosing her. `conflict` is a hard block (the server refuses the
 * assignment too); the other two are warnings the admin may knowingly override.
 */
export const AdminBookingCandidateSchema = z.object({
  /** NannyProfile id — what PATCH /nanny takes. */
  id: z.number().int(),
  name: z.string(),
  phone: z.string().nullable(),
  /** Cached average rating; 0 until she has a review. */
  rating: z.number(),
  reviewCount: z.number().int(),
  /** She already holds a booking overlapping this window. */
  conflict: z.boolean(),
  /** Names of the booking's skill add-ons she doesn't hold; empty when matching is off. */
  missingSkills: z.array(z.string()),
  /** Home-to-booking distance; null when either side has no coordinates. */
  distanceKm: z.number().nullable(),
  /** Beyond the configured broadcast radius (never true when radius is 0 or distance is null). */
  outsideRadius: z.boolean(),
});
export type AdminBookingCandidate = z.infer<typeof AdminBookingCandidateSchema>;

// ──────────────────────────────────────────────────────────────
// Admin booking editor (edit inputs → re-price → settle the money delta)
// ──────────────────────────────────────────────────────────────

/**
 * The editable inputs of a booking — everything the mother originally chose that
 * affects the price. The admin edits these; the server re-prices with the same
 * engine and gates as booking creation, so a manual money override is never
 * needed (and never allowed).
 *
 * Wall-clock in PLATFORM_TIMEZONE, same contract as CreateBookingSchema.
 */
export const AdminEditBookingSchema = z.object({
  startTime: wallClockField('startTime'),
  endTime: wallClockField('endTime'),
  /** Who the booking is for; drives the extra-child fee. At least one child. */
  children: z.array(BookingChildSchema).min(1),
  /** Selected paid skill add-ons. Unknown/inactive ids are rejected server-side. */
  skillIds: z.array(z.number().int()).default([]),
  /**
   * Promo code to apply. `null` clears an existing promo; `undefined` leaves the
   * current one unchanged. Only changeable before payment (see the service).
   */
  promoCode: z.string().trim().min(1).max(32).nullable().optional(),
  /** Apply available prepaid package hours. `undefined` = apply (default), `false` = skip. */
  usePackageHours: z.boolean().optional(),
  /** Care Points hours to redeem. 0/undefined = none. Bounded by the wallet server-side. */
  carePointsHours: z.number().int().min(0).optional(),
  /**
   * Move the booking to another of the mother's saved addresses (re-snapshots
   * it and the broadcast coordinates). `undefined` leaves it where it is.
   */
  addressId: z.number().int().positive().optional(),
});
export type AdminEditBookingInput = z.infer<typeof AdminEditBookingSchema>;

/** Commit variant: carries the optimistic revision token + a soft-warning ack. */
export const AdminEditBookingCommitSchema = AdminEditBookingSchema.extend({
  /** booking.updatedAt ISO echoed from the preview — rejects a stale edit (409). */
  revision: z.string().min(1),
  /** The admin has seen and accepted the soft (override-able) warnings. */
  acknowledgeSoftWarnings: z.boolean().default(false),
});
export type AdminEditBookingCommitInput = z.infer<typeof AdminEditBookingCommitSchema>;

/**
 * A validation finding on a proposed edit. `block` prevents Save entirely (the
 * edit would violate a booking option); `warn` is override-able by an admin who
 * knowingly accepts it (e.g. an out-of-window time on a running booking).
 */
export const AdminEditWarningSchema = z.object({
  code: z.string(),
  severity: z.enum(['block', 'warn']),
  message: z.string(),
  field: z.string().optional(),
});
export type AdminEditWarning = z.infer<typeof AdminEditWarningSchema>;

/** Compact money snapshot for the old-vs-new comparison in the preview rail. */
export const BookingMoneySummarySchema = z.object({
  totalAmount: z.number(),
  subtotal: z.number(),
  discountAmount: z.number(),
  effectiveHourlyRate: z.number(),
  durationHours: z.number(),
  durationMultiplier: z.number(),
  nannyAmount: z.number(),
  platformAmount: z.number(),
  packageHoursApplied: z.number(),
  packageCreditAmount: z.number(),
  rewardCreditHours: z.number(),
  rewardCreditPoints: z.number().int(),
  rewardCreditAmount: z.number(),
});
export type BookingMoneySummary = z.infer<typeof BookingMoneySummarySchema>;

/** Dry-run result of a proposed edit (POST /admin/bookings/:id/edit/preview). */
export const AdminEditPreviewResponseSchema = z.object({
  old: BookingMoneySummarySchema,
  new: BookingMoneySummarySchema,
  /** Sum of captured payments (amount − refundedAmount) tied to the booking. */
  amountPaid: z.number(),
  /** new.totalAmount − amountPaid. Negative = overpaid (refundable); positive = owes. */
  delta: z.number(),
  refundableAmount: z.number(),
  balanceDueAmount: z.number(),
  warnings: z.array(AdminEditWarningSchema),
  /** booking.updatedAt to echo back on commit for optimistic concurrency. */
  revision: z.string(),
});
export type AdminEditPreviewResponse = z.infer<typeof AdminEditPreviewResponseSchema>;

/**
 * Everything the admin editor needs to render bounded inputs (one GET call):
 * the selectable add-ons, the children/duration/window limits, the mother's
 * Care Points wallet + redemption rules, and her available prepaid package hours.
 */
export const AdminBookingEditContextSchema = z.object({
  skillAddOns: z.array(PublicSkillSchema),
  includedChildrenPerBooking: z.number().int(),
  maxChildrenPerBooking: z.number().int(),
  minBookingHours: z.number().int(),
  maxBookingHours: z.number().int(),
  bookingWindowStartHour: z.number().int(),
  bookingWindowEndHour: z.number().int(),
  carePoints: z.object({
    pointsBalance: z.number().int(),
    redemptionPointsPerHour: z.number().int(),
    minRedemptionPoints: z.number().int(),
  }),
  availablePackageHours: z.number(),
});
export type AdminBookingEditContext = z.infer<typeof AdminBookingEditContextSchema>;

/** Settlement summary attached to the commit / refund responses. */
export const BookingSettlementSchema = z.object({
  delta: z.number(),
  amountPaid: z.number(),
  refundableAmount: z.number(),
  balanceDueAmount: z.number(),
  /** The BookingAdjustment id created when the mother owes more; null otherwise. */
  adjustmentId: z.number().int().nullable(),
});
export type BookingSettlement = z.infer<typeof BookingSettlementSchema>;

export const AdminEditCommitResponseSchema = z.object({
  booking: AdminBookingDetailSchema,
  settlement: BookingSettlementSchema,
});
export type AdminEditCommitResponse = z.infer<typeof AdminEditCommitResponseSchema>;

/**
 * Refund a booking overpayment (POST /admin/bookings/:id/refund).
 * PAYMOB: money back to the card via Paymob's refund API (amount defaults to the
 * full refundable amount). CARE_POINTS: the admin grants a custom number of
 * points — the EGP charge-difference is shown in the UI only for reference, so
 * there is no fixed EGP→points conversion here.
 */
export const AdminRefundBookingSchema = z
  .object({
    method: z.enum(['PAYMOB', 'CARE_POINTS']),
    /** EGP to refund via Paymob. Omit to refund the full refundable amount. */
    amount: z.number().positive().optional(),
    /** Care Points to grant (CARE_POINTS only). */
    points: z.number().int().positive().optional(),
    reason: z.string().trim().min(1).max(500),
  })
  .superRefine((v, ctx) => {
    if (v.method === 'CARE_POINTS' && v.points === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['points'],
        message: 'Points are required for a Care Points refund',
      });
    }
  });
export type AdminRefundBookingInput = z.infer<typeof AdminRefundBookingSchema>;

export const AdminRefundResponseSchema = z.object({
  method: z.enum(['PAYMOB', 'CARE_POINTS']),
  /** EGP refunded to the card (PAYMOB); null for a Care Points refund. */
  refundedAmount: z.number().nullable(),
  /** Points granted (CARE_POINTS); null for a Paymob refund. */
  grantedPoints: z.number().int().nullable(),
  booking: AdminBookingDetailSchema,
});
export type AdminRefundResponse = z.infer<typeof AdminRefundResponseSchema>;

// ──────────────────────────────────────────────────────────────
// Nanny review queue (admin vetting of new nanny registrations)
// ──────────────────────────────────────────────────────────────

/**
 * Approval-status filter shared by the Nannies tab, the Mommies tab and the
 * parent ID-review gallery — the same four states plus ALL.
 */
export const AdminApprovalStatusFilterSchema = z.enum([
  'ALL',
  'PENDING_ID',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
]);
export type AdminApprovalStatusFilter = z.infer<typeof AdminApprovalStatusFilterSchema>;

/**
 * The camera parents watch during a nanny's bookings. A nanny can hold only
 * one through the console; if older data gave her several, it's the newest —
 * the same one the booking feed resolves to.
 */
export const AdminNannyCameraSchema = z.object({
  id: z.number().int(),
  name: z.string(),
});
export type AdminNannyCamera = z.infer<typeof AdminNannyCameraSchema>;

/** Give a nanny a free camera, or take hers away with null (PUT /admin/nannies/:id/camera). */
export const AssignNannyCameraSchema = z.object({
  cameraId: z.number().int().positive().nullable(),
});
export type AssignNannyCameraInput = z.infer<typeof AssignNannyCameraSchema>;

export const AdminNannySchema = z.object({
  /** NannyProfile id (used by approve/reject endpoints). */
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  dateOfBirth: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  bio: z.string().nullable(),
  location: z.string().nullable(),
  yearsOfExperience: z.number().int().nullable(),
  certifications: z.array(PublicCertificationSchema),
  skills: z.array(AdminNannySkillSchema),
  /** Null when no camera is assigned to her. */
  camera: AdminNannyCameraSchema.nullable(),
  isEmailVerified: z.boolean(),
  isPhoneVerified: z.boolean(),
  approvalStatus: ApprovalStatusSchema,
  /** Kind of ID on file (passport → front only); null until uploaded. */
  idDocumentType: IdDocumentTypeSchema.nullable(),
  rejectionReason: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  /** Both sides of the nanny's uploaded ID document, for admin KYC review. */
  idDocumentFrontUrl: z.string().nullable(),
  idDocumentBackUrl: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminNanny = z.infer<typeof AdminNannySchema>;

/** The Nannies directory sorts by the user columns plus her camera. */
export const AdminNannySortKeySchema = z.enum([...AdminUserSortKeySchema.options, 'camera']);
export type AdminNannySortKey = z.infer<typeof AdminNannySortKeySchema>;

/** Paginated nanny list query (GET /admin/nannies). A directory, so newest first. */
export const AdminNannyListQuerySchema = AdminUserDirectoryQuerySchema.extend({
  sortBy: AdminNannySortKeySchema.catch('registered').default('registered'),
  status: AdminApprovalStatusFilterSchema.catch('PENDING_REVIEW').default('PENDING_REVIEW'),
});
export type AdminNannyListQuery = z.infer<typeof AdminNannyListQuerySchema>;

/**
 * Nanny detail page (GET /admin/nannies/:id): the list fields plus the underlying
 * User id, the nanny's lifetime earnings ("amount gained"), the raw first/last
 * name split, and the registration-captured fields the KYC list view doesn't
 * need but the admin profile editor seeds from (age ranges, availability,
 * weekly schedule). Mirrors the `AdminMotherDetailSchema` precedent.
 */
export const AdminNannyDetailSchema = AdminNannySchema.extend({
  /** The underlying User id — distinct from `id`, which is the NannyProfile id. */
  userId: z.number().int(),
  /** Raw first/last name split so the profile editor can bind them without re-parsing `name`. */
  firstName: z.string(),
  lastName: z.string(),
  ageRanges: z.array(z.string()),
  availabilityType: AvailabilityTypeSchema,
  schedule: WeeklyScheduleSchema.nullable(),
  /** Home pin (from the user row); null when never captured. */
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  /** Lifetime earnings: sum of `nannyAmount` across the nanny's COMPLETED bookings (EGP). */
  amountGained: z.number(),
  /** Number of COMPLETED bookings contributing to `amountGained`. */
  completedBookings: z.number().int(),
  /**
   * Her single home base — what `location` is derived from. Null only for an
   * account that registered without coordinates; PUT /nannies/:id/address
   * creates it.
   */
  address: AddressSchema.nullable(),
});
export type AdminNannyDetail = z.infer<typeof AdminNannyDetailSchema>;

/**
 * Body for PUT /admin/nannies/:id/address — the one place a nanny's address
 * changes after registration. No label or default flag: she has exactly one,
 * and it is always "Home".
 */
export const AdminUpsertNannyAddressSchema = AddressInputSchema.omit({
  label: true,
  isDefault: true,
});
export type AdminUpsertNannyAddressInput = z.infer<typeof AdminUpsertNannyAddressSchema>;

export const RejectNannySchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});
export type RejectNannyInput = z.infer<typeof RejectNannySchema>;

// ──────────────────────────────────────────────────────────────
// Mothers directory (admin read-only list of parent accounts)
// ──────────────────────────────────────────────────────────────

export const AdminMotherSchema = z.object({
  /** User id. */
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  /** Home address captured at registration (single source of truth). */
  location: z.string().nullable(),
  isEmailVerified: z.boolean(),
  isPhoneVerified: z.boolean(),
  isActive: z.boolean(),
  /** Admin approval state — for a parent, whether her ID checked out. */
  approvalStatus: ApprovalStatusSchema.nullable(),
  idDocumentType: IdDocumentTypeSchema.nullable(),
  rejectionReason: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  /** Both sides of the mother's uploaded ID document, for admin KYC review. */
  idDocumentFrontUrl: z.string().nullable(),
  idDocumentBackUrl: z.string().nullable(),
  /** Number of bookings this mother has placed. */
  bookingCount: z.number().int(),
  createdAt: z.string(),
  /** Last time she opened the app (POST /me/app-open); null if never recorded. */
  lastAppOpenAt: z.string().nullable(),
});
export type AdminMother = z.infer<typeof AdminMotherSchema>;

/** The Mommies directory sorts by the user columns plus her last app open. */
export const AdminMotherSortKeySchema = z.enum([...AdminUserSortKeySchema.options, 'lastAppOpenAt']);
export type AdminMotherSortKey = z.infer<typeof AdminMotherSortKeySchema>;

/**
 * The Mommies tab's "Last app open" filter: opened within 7 / 30 days, not
 * opened in 30 / 90 days (never counts as not opened), or never opened.
 */
export const AdminMotherLastAppOpenFilterSchema = z.enum([
  'ANY',
  'WITHIN_7',
  'WITHIN_30',
  'NOT_30',
  'NOT_90',
  'NEVER',
]);
export type AdminMotherLastAppOpenFilter = z.infer<typeof AdminMotherLastAppOpenFilterSchema>;

/** Paginated mother list query (GET /admin/mothers). A directory, so newest first. */
export const AdminMotherListQuerySchema = AdminUserDirectoryQuerySchema.extend({
  sortBy: AdminMotherSortKeySchema.catch('registered').default('registered'),
  status: AdminApprovalStatusFilterSchema.catch('ALL').default('ALL'),
  lastAppOpen: AdminMotherLastAppOpenFilterSchema.catch('ANY').default('ANY'),
});
export type AdminMotherListQuery = z.infer<typeof AdminMotherListQuerySchema>;

/**
 * Mother detail page (GET /admin/mothers/:id): the list fields plus the raw
 * first/last name split so the edit form can bind them without re-parsing the
 * combined `name`. Mirrors the AdminNannyDetail precedent.
 */
export const AdminMotherDetailSchema = AdminMotherSchema.extend({
  firstName: z.string(),
  /** May be the '-' placeholder when the account has no last name. */
  lastName: z.string(),
  /** Her address book, default first. Read-only in the console. */
  addresses: z.array(AddressSchema),
  /**
   * Hours across her bookings, paid extensions included — cancelled and
   * refunded bookings left out, unlike `bookingCount`.
   */
  hoursBooked: z.number(),
});
export type AdminMotherDetail = z.infer<typeof AdminMotherDetailSchema>;

/**
 * Partial update for a mother account (PATCH /admin/mothers/:id). Only these
 * fields are editable from the admin console — email/phone (Firebase Auth
 * identity), verification flags, and address (tied to matching coordinates)
 * are intentionally omitted.
 */
export const UpdateAdminMotherSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    /** Empty string is allowed; the service stores '-' as the "no last name" placeholder. */
    lastName: z.string().trim().max(100).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'At least one field must be provided',
  });
export type UpdateAdminMotherInput = z.infer<typeof UpdateAdminMotherSchema>;

/**
 * Partial update for a nanny account (PATCH /admin/nannies/:id). A nanny
 * cannot edit her own profile, so the console can correct every field she
 * entered at registration — name, photo, date of birth, bio, experience, age
 * ranges, availability, schedule, certifications. Her address (line + pin) is
 * PUT /admin/nannies/:id/address instead. Email and phone (Firebase Auth
 * identity) and the ID images (she re-uploads after a reject) are
 * intentionally not here.
 */
export const UpdateAdminNannySchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    avatarUrl: z.string().url().nullable().optional(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be YYYY-MM-DD')
      .optional(),
    // No location or pin here: her address is edited through
    // PUT /admin/nannies/:id/address so the line parents read and the pin
    // proximity matching uses can never drift apart.
    bio: z.string().trim().max(600).optional(),
    yearsOfExperience: z.number().int().min(0).max(60).optional(),
    ageRanges: z.array(z.string()).optional(),
    availabilityType: AvailabilityTypeSchema.optional(),
    schedule: WeeklyScheduleSchema.optional(),
    certificationIds: z.array(z.number().int().positive()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update.' });
export type UpdateAdminNanny = z.infer<typeof UpdateAdminNannySchema>;

// ──────────────────────────────────────────────────────────────
// Parent ID review queue (a parent's approval is an ID check)
// ──────────────────────────────────────────────────────────────

/**
 * One card in the parent ID-review gallery. Nannies are not here: their ID is
 * reviewed on the nanny detail page as part of approving the application.
 */
export const AdminIdReviewSchema = z.object({
  /** User id — what the mother approve/reject endpoints are keyed by. */
  id: z.number().int(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  location: z.string().nullable(),
  idDocumentType: IdDocumentTypeSchema.nullable(),
  idDocumentFrontUrl: z.string().nullable(),
  idDocumentBackUrl: z.string().nullable(),
  approvalStatus: ApprovalStatusSchema.nullable(),
  rejectionReason: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type AdminIdReview = z.infer<typeof AdminIdReviewSchema>;

/**
 * Paginated parent ID-review query (GET /admin/id-reviews). Defaults to the
 * pending queue, oldest first — this list is worked through, so the person who
 * has been waiting longest is offered first. The console shows that choice as a
 * sort control, so it reads as a decision rather than as the per-role tabs
 * mysteriously running the other way.
 */
export const AdminIdReviewListQuerySchema = AdminSortedListQuerySchema.extend({
  status: AdminApprovalStatusFilterSchema.catch('PENDING_REVIEW').default('PENDING_REVIEW'),
  sort: AdminSortOrderSchema.catch('oldest').default('oldest'),
});
export type AdminIdReviewListQuery = z.infer<typeof AdminIdReviewListQuerySchema>;

// ──────────────────────────────────────────────────────────────
// Community moderation (review queue for every post type) + official listings
// ──────────────────────────────────────────────────────────────

/** Moderation filter for the queue. Defaults to the pending queue. */
export const AdminCommunityStatusFilterSchema = z.enum(['ALL', 'PENDING', 'APPROVED', 'REJECTED']);
export type AdminCommunityStatusFilter = z.infer<typeof AdminCommunityStatusFilterSchema>;

/** Post-type filter for the queue. `ALL` is the default: one queue, oldest first. */
export const AdminCommunityTypeFilterSchema = z.enum(['ALL', 'QA', 'MARKETPLACE', 'EVENT']);
export type AdminCommunityTypeFilter = z.infer<typeof AdminCommunityTypeFilterSchema>;

/** One row in the admin community table — any post type. */
export const AdminCommunityPostSchema = z.object({
  /** CommunityPost id. */
  id: z.number().int(),
  type: CommunityPostTypeSchema,
  /** Null for a Q&A post with no headline — show the body instead. */
  title: z.string().nullable(),
  body: z.string().nullable(),
  price: z.number().nullable(),
  imageUrls: z.array(z.string()),
  tags: z.array(z.string()),
  /** Events only. */
  location: z.string().nullable(),
  eventStartsAt: z.string().nullable(),
  maxAttendees: z.number().int().nullable(),
  rsvpCount: z.number().int(),
  moderationStatus: PostModerationStatusSchema,
  rejectionReason: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  /** Platform-authored listing — pinned in the feed and never reviewed. */
  isOfficial: z.boolean(),
  /** Official listings only: the number buyers contact instead of messaging. */
  contactPhone: z.string().nullable(),
  /** Author. For an official listing this is the admin who created it. */
  author: z.object({
    id: z.number().int(),
    name: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AdminCommunityPost = z.infer<typeof AdminCommunityPostSchema>;

/** Columns the community table can be sorted by. `submitted` is the post's creation time. */
export const AdminCommunitySortKeySchema = z.enum([
  'id',
  'title',
  'type',
  'author',
  'status',
  'submitted',
]);
export type AdminCommunitySortKey = z.infer<typeof AdminCommunitySortKeySchema>;

/**
 * Paginated queue query (GET /admin/community/posts). Oldest submission first by
 * default — the pending queue is a work queue, so the longest wait is served first.
 */
export const AdminCommunityPostListQuerySchema = AdminListQuerySchema.extend({
  type: AdminCommunityTypeFilterSchema.catch('ALL').default('ALL'),
  status: AdminCommunityStatusFilterSchema.catch('PENDING').default('PENDING'),
  sortBy: AdminCommunitySortKeySchema.catch('submitted').default('submitted'),
  sortDir: AdminSortDirSchema.catch('asc').default('asc'),
});
export type AdminCommunityPostListQuery = z.infer<typeof AdminCommunityPostListQuerySchema>;

/**
 * The reason is mandatory here (unlike `RejectNannySchema`) — the author has to
 * know what to change before she resubmits.
 */
export const RejectPostSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required').max(500),
});
export type RejectPostInput = z.infer<typeof RejectPostSchema>;

// ── Official posts (events, Q&A and listings published as Mom's Hub) ──

const officialTags = z.array(CommunityTagSchema).max(5, 'At most 5 tags allowed').default([]);
const officialPhotos = z.array(z.string().url()).max(4).default([]);

/**
 * An official post, published by an admin and live at once. The fields mirror
 * what a mother fills in for the same type (`CreateCommunityPostSchema`), plus a
 * contact phone on listings. An event's start is platform wall-clock, like
 * every other time the console sends; the backend converts it to UTC.
 */
export const CreateOfficialPostSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('marketplace'),
    title: z.string().trim().min(1, 'Product name is required').max(200),
    body: z.string().trim().max(2000).optional(),
    price: z.number().positive('Price must be greater than 0'),
    imageUrls: z.array(z.string().url()).min(1, 'At least one image is required').max(4),
    tags: officialTags,
    contactPhone: PhoneNumberSchema,
  }),
  z.object({
    type: z.literal('event'),
    title: z.string().trim().min(1, 'Event name is required').max(200),
    body: z.string().trim().max(2000).optional(),
    eventStartsAt: wallClockField('Event date and time'),
    location: z.string().trim().min(1, 'Location is required').max(500),
    price: z.number().nonnegative().optional(),
    maxAttendees: z.number().int().positive().optional(),
    imageUrls: officialPhotos,
    tags: officialTags,
  }),
  z.object({
    type: z.literal('qa'),
    title: z.string().trim().max(200).optional(),
    body: z.string().trim().min(1, 'Body is required').max(2000),
    imageUrls: officialPhotos,
    tags: officialTags,
  }),
]);
export type CreateOfficialPostInput = z.infer<typeof CreateOfficialPostSchema>;

/**
 * An edit to an official post. A post never changes type, so this is flat; the
 * service refuses fields that don't belong to the stored type and keeps each
 * type's required fields. `null` clears: a Q&A title, a description, an event's
 * price (free again) or its attendee cap.
 */
export const UpdateOfficialPostSchema = z.object({
  title: z.string().trim().min(1).max(200).nullable().optional(),
  body: z.string().trim().min(1).max(2000).nullable().optional(),
  imageUrls: z.array(z.string().url()).max(4).optional(),
  tags: z.array(CommunityTagSchema).max(5, 'At most 5 tags allowed').optional(),
  price: z.number().nonnegative().nullable().optional(),
  contactPhone: PhoneNumberSchema.optional(),
  eventStartsAt: wallClockField('Event date and time').optional(),
  location: z.string().trim().min(1).max(500).optional(),
  maxAttendees: z.number().int().positive().nullable().optional(),
});
export type UpdateOfficialPostInput = z.infer<typeof UpdateOfficialPostSchema>;

// ──────────────────────────────────────────────────────────────
// Admin user management (superuser only)
// ──────────────────────────────────────────────────────────────

/**
 * Creates an admin (full access) or an operator (access defined per section).
 * SUPERUSER is deliberately not creatable — the root account is seeded.
 */
export const CreateAdminSchema = z
  .object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(8).max(128),
    role: AdminRoleSchema.exclude(['SUPERUSER']).default('OPERATOR'),
    /** Ignored for an ADMIN — full access isn't stored as a permission map. */
    permissions: OperatorPermissionsSchema.default({}),
  })
  .refine((v) => v.role !== 'OPERATOR' || Object.values(v.permissions).some((l) => l !== 'NONE'), {
    message: 'Give the operator access to at least one section.',
    path: ['permissions'],
  });
export type CreateAdminInput = z.infer<typeof CreateAdminSchema>;

/** Partial update of an admin/operator account (PATCH /admin/admins/:id). */
export const UpdateAdminUserSchema = z
  .object({
    name: z.string().min(2).max(100).optional(),
    permissions: OperatorPermissionsSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update.' });
export type UpdateAdminUserInput = z.infer<typeof UpdateAdminUserSchema>;

export const AdminUserSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  role: AdminRoleSchema,
  /** Empty for ADMIN/SUPERUSER — see `effectivePermissions` on the backend. */
  permissions: OperatorPermissionsSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;
