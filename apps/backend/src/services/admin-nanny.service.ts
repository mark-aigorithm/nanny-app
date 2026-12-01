import type { Prisma } from '@prisma/client';
import { BookingStatus, ApprovalStatus } from '@prisma/client';

import type {
  Address as AddressDto,
  AdminApprovalStatusFilter,
  AdminNanny,
  AdminNannyDetail,
  AdminSortDir,
  AdminUpsertNannyAddressInput,
  AdminNannyListQuery,
  AdminUserSortKey,
  PaginationMeta,
  RejectNannyInput,
  SetNannySkillsInput,
  UpdateAdminNanny,
  WeeklySchedule,
} from '@nanny-app/shared';

import { prisma } from '@backend/db/prisma';
import { errors } from '@backend/lib/errors';
import { deleteStorageObjectByUrl } from '@backend/lib/storage';
import { ACTIVE_BOOKING_STATUSES } from '@backend/services/account-deletion.service';
import { createInAppNotification, dispatchPush } from '@backend/services/notification.service';
import { toAddressDto, upsertNannyAddress } from '@backend/services/address.service';
import { invalidateIdDocument } from '@backend/services/id-document.service';
import { writeNannyProfileFields } from '@backend/services/nanny.service';

const nannyInclude = {
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      dateOfBirth: true,
      avatarUrl: true,
      // Her single home base; `location`, the pin and the editor's address come from it.
      addresses: { where: { isDefault: true, deletedAt: null }, take: 1 },
      isEmailVerified: true,
      isPhoneVerified: true,
      // The admin's decision on her application, plus her ID document.
      approvalStatus: true,
      idDocumentType: true,
      rejectionReason: true,
      reviewedAt: true,
      idDocumentFrontUrl: true,
      idDocumentBackUrl: true,
      // The feed parents watch: her newest active camera, the same pick as
      // findNannyCamera in booking-camera.service.
      cameras: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, name: true },
      },
    },
  },
  // A skill deleted from the catalog is gone from her profile too; a
  // deactivated one stays, flagged, so the console can show and keep it.
  nannySkills: {
    where: { deletedAt: null, skill: { deletedAt: null } },
    include: { skill: true },
  },
  nannyCertifications: {
    where: { deletedAt: null },
    include: { certification: true },
  },
} satisfies Prisma.NannyProfileInclude;

type AdminNannyRow = Prisma.NannyProfileGetPayload<{ include: typeof nannyInclude }>;

function toDto(row: AdminNannyRow): AdminNanny {
  return {
    id: row.id,
    name: `${row.user.firstName} ${row.user.lastName}`.trim(),
    email: row.user.email,
    phone: row.user.phone,
    dateOfBirth: row.user.dateOfBirth ? row.user.dateOfBirth.toISOString().slice(0, 10) : null,
    avatarUrl: row.user.avatarUrl,
    bio: row.bio,
    // Home location is her address row (single source of truth).
    location: row.user.addresses[0]?.formattedAddress ?? null,
    yearsOfExperience: row.yearsOfExperience,
    certifications: row.nannyCertifications.map((nc) => ({
      id: nc.certification.id,
      name: nc.certification.name,
    })),
    skills: row.nannySkills.map((ns) => ({
      id: ns.skill.id,
      name: ns.skill.name,
      feeType: ns.skill.feeType,
      feeValue: Number(ns.skill.feeValue),
      isActive: ns.skill.isActive,
    })),
    camera: row.user.cameras[0] ?? null,
    isEmailVerified: row.user.isEmailVerified,
    isPhoneVerified: row.user.isPhoneVerified,
    approvalStatus: row.user.approvalStatus ?? ApprovalStatus.PENDING_REVIEW,
    idDocumentType: row.user.idDocumentType,
    rejectionReason: row.user.rejectionReason,
    reviewedAt: row.user.reviewedAt?.toISOString() ?? null,
    idDocumentFrontUrl: row.user.idDocumentFrontUrl,
    idDocumentBackUrl: row.user.idDocumentBackUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Column sort → Prisma order for the Nannies directory. */
function nannyOrderBy(
  sortBy: AdminUserSortKey,
  sortDir: AdminSortDir,
): Prisma.NannyProfileOrderByWithRelationInput[] {
  const orders: Record<AdminUserSortKey, Prisma.NannyProfileOrderByWithRelationInput[]> = {
    // The ID column: the id tiebreak below is the whole order.
    id: [],
    name: [{ user: { firstName: sortDir } }, { user: { lastName: sortDir } }],
    email: [{ user: { email: sortDir } }],
    registered: [{ createdAt: sortDir }],
    // The approval_status enum's own order: awaiting ID → in review → approved → rejected.
    status: [{ user: { approvalStatus: sortDir } }],
  };
  // The id tiebreak keeps equal rows in a fixed order, so pages never overlap.
  return [...orders[sortBy], { id: sortDir }];
}

/**
 * Paginated nanny directory for the admin Users page, sorted by whichever
 * column header the console last clicked (newest sign-ups first by default).
 */
export async function listAdminNannies(
  status: AdminApprovalStatusFilter,
  { page, limit, sortBy, sortDir }: Omit<AdminNannyListQuery, 'status'>,
): Promise<{ nannies: AdminNanny[]; meta: PaginationMeta }> {
  const where: Prisma.NannyProfileWhereInput = {
    deletedAt: null,
    user: {
      deletedAt: null,
      ...(status !== 'ALL' ? { approvalStatus: status as ApprovalStatus } : {}),
    },
  };

  if (sortBy === 'camera') return listNanniesByCamera(where, { page, limit, sortDir });

  const [total, rows] = await prisma.$transaction([
    prisma.nannyProfile.count({ where }),
    prisma.nannyProfile.findMany({
      where,
      include: nannyInclude,
      orderBy: nannyOrderBy(sortBy, sortDir),
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    nannies: rows.map(toDto),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * One page of the directory ordered by camera name. Her camera sits across a
 * to-many relation, which Prisma can't order by, so every matching nanny is
 * ranked here on just her id and camera name, and only the page is loaded in
 * full. Nannies without a camera come last whichever way it runs.
 */
async function listNanniesByCamera(
  where: Prisma.NannyProfileWhereInput,
  { page, limit, sortDir }: { page: number; limit: number; sortDir: AdminSortDir },
): Promise<{ nannies: AdminNanny[]; meta: PaginationMeta }> {
  const candidates = await prisma.nannyProfile.findMany({
    where,
    select: { id: true, user: { select: { cameras: nannyInclude.user.select.cameras } } },
  });
  const sign = sortDir === 'asc' ? 1 : -1;
  const ranked = candidates
    .map((row) => ({ id: row.id, camera: row.user.cameras[0]?.name ?? null }))
    .sort((a, b) => {
      if (a.camera === null || b.camera === null) {
        if (a.camera !== b.camera) return a.camera === null ? 1 : -1;
      } else {
        const byName = a.camera.localeCompare(b.camera, undefined, {
          sensitivity: 'base',
          numeric: true,
        });
        if (byName !== 0) return sign * byName;
      }
      return sign * (a.id - b.id);
    });

  const pageIds = ranked.slice((page - 1) * limit, page * limit).map((row) => row.id);
  const rows = await prisma.nannyProfile.findMany({
    where: { id: { in: pageIds } },
    include: nannyInclude,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const nannies = pageIds.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toDto(row)] : [];
  });
  const total = ranked.length;
  return { nannies, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

/**
 * Detail DTO: the list fields plus the raw first/last name split and the
 * registration-captured fields (age ranges, availability, weekly schedule)
 * the profile editor seeds from — mirrors `toMotherDetailDto`'s precedent.
 */
function toDetailDto(
  row: AdminNannyRow,
): Omit<AdminNannyDetail, 'userId' | 'amountGained' | 'completedBookings'> {
  const home = row.user.addresses[0];
  return {
    ...toDto(row),
    firstName: row.user.firstName,
    lastName: row.user.lastName,
    ageRanges: row.ageRanges,
    availabilityType: row.availabilityType,
    schedule: (row.schedule as WeeklySchedule) ?? null,
    // The pin, flattened off her address row for the list/detail consumers
    // that predate the address object.
    latitude: home ? Number(home.latitude) : null,
    longitude: home ? Number(home.longitude) : null,
    address: home ? toAddressDto(home) : null,
  };
}

/**
 * Full detail for a single nanny (admin detail page): profile + skills, the
 * underlying User id, and lifetime earnings ("amount gained") aggregated from
 * `nannyAmount` across her COMPLETED bookings.
 */
export async function getAdminNanny(id: number): Promise<AdminNannyDetail> {
  const profile = await findReviewableNanny(id);

  const earnings = await prisma.booking.aggregate({
    where: {
      nannyProfileId: id,
      status: BookingStatus.COMPLETED,
      deletedAt: null,
    },
    _sum: { nannyAmount: true },
    _count: true,
  });

  return {
    ...toDetailDto(profile),
    userId: profile.user.id,
    amountGained: earnings._sum.nannyAmount?.toNumber() ?? 0,
    completedBookings: earnings._count,
  };
}

async function findReviewableNanny(id: number): Promise<AdminNannyRow> {
  const profile = await prisma.nannyProfile.findFirst({
    where: { id, deletedAt: null, user: { deletedAt: null } },
    include: nannyInclude,
  });
  if (!profile) throw errors.notFound('Nanny not found');
  return profile;
}

/**
 * Admin approves a nanny's application after reviewing her profile and ID:
 * PENDING_REVIEW / REJECTED → APPROVED, then notifies her (in-app + push)
 * that she can start using the app.
 */
export async function approveNanny(id: number): Promise<AdminNanny> {
  const profile = await findReviewableNanny(id);
  if (profile.user.approvalStatus === ApprovalStatus.APPROVED) {
    throw errors.badRequest('This nanny is already approved.');
  }
  if (!profile.user.idDocumentFrontUrl && !profile.user.idDocumentBackUrl) {
    throw errors.badRequest('There is no ID on file to approve.');
  }

  await prisma.user.update({
    where: { id: profile.user.id },
    data: {
      approvalStatus: ApprovalStatus.APPROVED,
      reviewedAt: new Date(),
      rejectionReason: null,
    },
  });

  const title = 'Your profile is approved!';
  const body = "Welcome to Mom's Hub — you can now sign in and start receiving bookings.";
  await createInAppNotification({
    userId: profile.user.id,
    type: 'NANNY_APPROVED',
    title,
    body,
  });
  await dispatchPush(profile.user.id, {
    title,
    body,
    data: { type: 'nanny_approved', title },
  });

  return toDto(await findReviewableNanny(id));
}

/**
 * Admin rejects a nanny application. The optional reason is stored and shown
 * to the nanny on her pending-review screen.
 */
export async function rejectNanny(id: number, input: RejectNannyInput): Promise<AdminNanny> {
  const profile = await findReviewableNanny(id);
  if (profile.user.approvalStatus === ApprovalStatus.REJECTED) {
    throw errors.badRequest('This nanny is already rejected.');
  }

  // Clear the ID: null the URLs (in the same write as the status) and best-effort
  // delete the underlying Storage files so the nanny must re-upload.
  const { idDocumentFrontUrl, idDocumentBackUrl } = profile.user;
  await prisma.user.update({
    where: { id: profile.user.id },
    data: {
      approvalStatus: ApprovalStatus.REJECTED,
      reviewedAt: new Date(),
      rejectionReason: input.reason ?? null,
      idDocumentFrontUrl: null,
      idDocumentBackUrl: null,
    },
  });
  await deleteStorageObjectByUrl(idDocumentFrontUrl);
  await deleteStorageObjectByUrl(idDocumentBackUrl);

  const title = 'Update on your application';
  const body = input.reason
    ? `Your nanny application was not approved: ${input.reason}`
    : 'Your nanny application was not approved. Please contact support for details.';
  await createInAppNotification({
    userId: profile.user.id,
    type: 'NANNY_REJECTED',
    title,
    body,
  });
  await dispatchPush(profile.user.id, {
    title,
    body,
    data: { type: 'nanny_rejected', title },
  });

  return toDto(await findReviewableNanny(id));
}

/**
 * Admin sends a nanny's ID back for a new upload (any status with an ID on
 * file) — refused while she has active bookings, because the in-app guard
 * that moves her out of the `(nanny)` screens as soon as she leaves APPROVED
 * would lock her out of shifts she still holds.
 */
export async function invalidateNannyId(id: number, input: RejectNannyInput): Promise<AdminNanny> {
  const profile = await findReviewableNanny(id);

  const activeBookings = await prisma.booking.count({
    where: {
      deletedAt: null,
      nannyProfileId: profile.id,
      status: { in: ACTIVE_BOOKING_STATUSES },
    },
  });
  if (activeBookings > 0) {
    throw errors.conflict(
      "She has active bookings. Request a new ID once they're finished or reassigned.",
    );
  }

  await invalidateIdDocument(profile.user, input, 'NANNY');
  return toDto(await findReviewableNanny(id));
}

/**
 * Reconcile a nanny's skill links to exactly `skillIds`, run inside a
 * caller-provided transaction (the admin skill-editor and registration, which
 * populates the profile with the skills chosen during sign-up). Every desired
 * id must reference a non-deleted skill in the catalog, and a *new* assignment
 * must be active. A skill she already holds may stay after it is deactivated —
 * otherwise any edit to her skills would fail until the admin noticed and
 * removed it — but once removed it can't be re-added while inactive. Parents
 * never see inactive skills, so keeping one doesn't put its fee in front of
 * them. Rows no longer wanted are soft-deleted; previously soft-deleted rows
 * are reactivated because the `@@unique([nannyProfileId, skillId])` constraint
 * spans soft-deleted rows too, so a plain create would collide.
 */
export async function reconcileNannySkills(
  tx: Prisma.TransactionClient,
  nannyProfileId: number,
  skillIds: number[],
): Promise<void> {
  const desiredIds = [...new Set(skillIds)];
  const existingRows = await tx.nannySkill.findMany({
    where: { nannyProfileId },
    select: { id: true, skillId: true, deletedAt: true },
  });

  if (desiredIds.length > 0) {
    const heldIds = existingRows.filter((r) => r.deletedAt === null).map((r) => r.skillId);
    const valid = await tx.skill.findMany({
      where: {
        id: { in: desiredIds },
        deletedAt: null,
        OR: [{ isActive: true }, { id: { in: heldIds } }],
      },
      select: { id: true },
    });
    if (valid.length !== desiredIds.length) {
      throw errors.badRequest('One or more skills are invalid or inactive.');
    }
  }
  const desired = new Set(desiredIds);
  const bySkillId = new Map(existingRows.map((r) => [r.skillId, r]));

  // Soft-delete rows that are currently active but no longer wanted.
  const toRemove = existingRows
    .filter((r) => r.deletedAt === null && !desired.has(r.skillId))
    .map((r) => r.id);
  if (toRemove.length > 0) {
    await tx.nannySkill.updateMany({
      where: { id: { in: toRemove } },
      data: { deletedAt: new Date() },
    });
  }

  // Add or reactivate the desired skills.
  for (const skillId of desiredIds) {
    const row = bySkillId.get(skillId);
    if (!row) {
      await tx.nannySkill.create({ data: { nannyProfileId, skillId } });
    } else if (row.deletedAt !== null) {
      await tx.nannySkill.update({ where: { id: row.id }, data: { deletedAt: null } });
    }
  }
}

/**
 * Replaces a nanny's assigned skills with exactly `skillIds` (admin action).
 * Reconciliation itself is shared with registration via `reconcileNannySkills`.
 */
export async function setNannySkills(
  nannyProfileId: number,
  input: SetNannySkillsInput,
): Promise<AdminNanny> {
  const nanny = await prisma.nannyProfile.findFirst({
    where: { id: nannyProfileId, deletedAt: null, user: { deletedAt: null } },
    select: { id: true },
  });
  if (!nanny) throw errors.notFound('Nanny not found');

  await prisma.$transaction((tx) => reconcileNannySkills(tx, nannyProfileId, input.skillIds));

  const updated = await prisma.nannyProfile.findUniqueOrThrow({
    where: { id: nannyProfileId },
    include: nannyInclude,
  });
  return toDto(updated);
}

/**
 * Admin rewrites a nanny's single address (PUT /admin/nannies/:id/address) —
 * the only way it changes after registration. Returns the saved row; the
 * detail page re-reads `location` and the pin from it.
 */
export async function updateAdminNannyAddress(
  nannyProfileId: number,
  input: AdminUpsertNannyAddressInput,
): Promise<AddressDto> {
  const profile = await findReviewableNanny(nannyProfileId);
  return upsertNannyAddress(profile.user.id, input);
}

/**
 * Admin edits a nanny's profile (PATCH /admin/nannies/:id) — every field she
 * entered at registration except her address: name, photo, date of birth,
 * bio, experience, age ranges, availability, schedule, certifications. Reuses
 * `writeNannyProfileFields`, the same core writer registration uses, so the
 * two writers of a nanny profile cannot drift.
 */
export async function updateAdminNanny(
  nannyProfileId: number,
  input: UpdateAdminNanny,
): Promise<AdminNannyDetail> {
  const profile = await findReviewableNanny(nannyProfileId);

  await prisma.$transaction((tx) =>
    writeNannyProfileFields(tx, {
      userId: profile.user.id,
      nannyProfileId: profile.id,
      fields: input,
    }),
  );

  return getAdminNanny(nannyProfileId);
}
