/**
 * Fixture seeding for the admin E2E suite, over real HTTP.
 *
 * Playwright drives the console; everything the console *reacts to* — a parent
 * booking, a nanny claiming it, a card payment — is created here by calling the
 * same public API the mobile app calls. That keeps the two-driver problem out
 * of the suite: only one surface is ever driven through a UI.
 *
 * Nothing is truncated between specs (the backend under test owns the database
 * for the whole run), so every fixture creates its own accounts under unique
 * emails and a unique surname. A spec finds its own row by that surname.
 */
import { chromium, type Browser } from '@playwright/test';

import { checkoutContext, payCheckout } from '../../../../test-support/paymob/checkout-driver.mjs';
import { resolvePaymobMode } from '../../../../test-support/paymob/mode.mjs';

import { waitForOtp } from './mailpit';

/**
 * Which Paymob seeded payments go through (PAYMOB_MODE, default the sandbox), and
 * so which backend the suite talks to. See test-support/paymob/mode.mjs.
 */
const PAYMOB = resolvePaymobMode([], process.env);

export const API_BASE_URL = process.env['E2E_API_BASE_URL'] ?? PAYMOB.backendUrl;
const EMULATOR_HOST = process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '127.0.0.1:9099';

/** The emulator ignores the key but still requires the parameter to be present. */
const IDENTITY_TOOLKIT = `http://${EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;
const API_KEY = 'fake-api-key';

/** Matches the password global-setup provisions the console roles with. */
const PASSWORD = 'test-password-123';

/**
 * Unique per call, and stable within one. Specs locate their own table row by
 * surname, so it has to be unrecognisable from any other spec's.
 */
let sequence = 0;
function unique(prefix: string): { email: string; surname: string } {
  sequence += 1;
  const stamp = `${Date.now().toString(36)}${sequence}`;
  return { email: `e2e-${prefix}-${stamp}@test.local`, surname: `${prefix}-${stamp}` };
}

function uniquePhone(): string {
  sequence += 1;
  return `+2015${String(Date.now()).slice(-6)}${String(sequence % 100).padStart(2, '0')}`;
}

// ── Auth ──────────────────────────────────────────────────────────

/** Creates an emulator account via the public sign-up endpoint and returns its ID token. */
async function signUp(email: string): Promise<string> {
  const response = await fetch(`${IDENTITY_TOOLKIT}/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });

  const body = (await response.json()) as { idToken?: string; error?: { message?: string } };
  if (!body.idToken) {
    throw new Error(
      `Emulator sign-up failed for ${email}: ${body.error?.message ?? response.status}. ` +
        'Is the Auth emulator running (pnpm test:env)?',
    );
  }
  return body.idToken;
}

/** Signs in an account that already exists — used for the seeded console roles. */
export async function signIn(email: string, password = PASSWORD): Promise<string> {
  const response = await fetch(`${IDENTITY_TOOLKIT}/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });

  const body = (await response.json()) as { idToken?: string; error?: { message?: string } };
  if (!body.idToken) {
    throw new Error(
      `Emulator sign-in failed for ${email}: ${body.error?.message ?? response.status}.`,
    );
  }
  return body.idToken;
}

// Fixed, not read from the environment: this must match playwright.config.ts's
// hardcoded emulator --project. A shell that happens to export the real
// FIREBASE_PROJECT_ID (e.g. a live-auth session run earlier) must not redirect
// this suite's admin-API calls at the live project.
const PROJECT_ID = 'demo-nannyapp';

/** The uid inside an emulator ID token (an unsigned JWT). */
function uidOf(idToken: string): string {
  const payload = idToken.split('.')[1];
  const claims = payload
    ? (JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { user_id?: string })
    : {};
  if (!claims.user_id) throw new Error('ID token carries no uid');
  return claims.user_id;
}

/** A download URL in the only shape /auth/register accepts: this user's own upload folder. */
function storageUrl(folder: 'avatars' | 'nanny-ids', uid: string, file: string): string {
  const objectPath = encodeURIComponent(`${folder}/${uid}/${file}`);
  return `https://firebasestorage.googleapis.com/v0/b/${PROJECT_ID}.appspot.com/o/${objectPath}?alt=media&token=e2e`;
}

/**
 * Puts a verified phone on the account, as both app wizards do before
 * /auth/register (which refuses a number the token's `phone_number` claim does
 * not carry), and returns a fresh ID token carrying it. `Bearer owner` is the
 * emulator's admin credential; this is the endpoint the Admin SDK uses.
 */
async function linkPhone(email: string, idToken: string, phoneNumber: string): Promise<string> {
  const response = await fetch(`${IDENTITY_TOOLKIT}/projects/${PROJECT_ID}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: uidOf(idToken), phoneNumber }),
  });
  if (!response.ok) {
    throw new Error(`Emulator phone link failed for ${email}: ${response.status} ${await response.text()}`);
  }
  return signIn(email);
}

// ── HTTP ──────────────────────────────────────────────────────────

type Json = Record<string, unknown>;

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function request(
  method: Method,
  path: string,
  token: string,
  body?: Json,
): Promise<{ status: number; payload: { data?: unknown; error?: string } | null }> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  const payload = (await response.json().catch(() => null)) as
    | { data?: unknown; error?: string }
    | null;

  return { status: response.status, payload };
}

async function call(method: Method, path: string, token: string, body?: Json): Promise<unknown> {
  const { status, payload } = await request(method, path, token, body);

  if (status < 200 || status >= 300) {
    throw new Error(
      `${method} ${path} failed with ${status}: ${payload?.error ?? '(no body)'}. ` +
        `Is the test backend running on ${API_BASE_URL} (${PAYMOB.backendScript})?`,
    );
  }

  return payload?.data;
}

/**
 * The status of a call that is *expected* to be refused.
 *
 * `call` throws on anything outside 2xx, which is what a seeding helper should
 * do — a broken fixture must fail loudly rather than leave a spec asserting
 * against nothing. But when the refusal *is* the assertion, the status is the
 * result, so it is returned instead of thrown.
 */
async function statusOf(method: Method, path: string, token: string, body?: Json): Promise<number> {
  return (await request(method, path, token, body)).status;
}

/**
 * Prove an address the way the registration wizard does: ask for a code, read
 * it out of Mailpit, exchange it for the one-time token `/auth/register` now
 * requires for both roles. Nothing is bypassed — the mail really is sent and
 * really is read back. Both routes are public, so no token is attached.
 */
async function proveEmail(email: string): Promise<string> {
  const sent = await fetch(`${API_BASE_URL}/auth/email/otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (sent.status !== 204) {
    const payload = (await sent.json().catch(() => null)) as { error?: string } | null;
    throw new Error(
      `Sending a code to ${email} failed with ${sent.status}: ${payload?.error ?? '(no body)'}. ` +
        `Is the test backend running on ${API_BASE_URL} with SMTP pointed at Mailpit?`,
    );
  }

  const code = await waitForOtp(email);

  const verified = await fetch(`${API_BASE_URL}/auth/email/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  const payload = (await verified.json().catch(() => null)) as {
    data?: { verificationToken?: string };
    error?: string;
  } | null;
  if (verified.status !== 200 || !payload?.data?.verificationToken) {
    throw new Error(
      `Verifying the code for ${email} failed with ${verified.status}: ${payload?.error ?? '(no body)'}.`,
    );
  }
  return payload.data.verificationToken;
}

/** A superuser token for the console account global-setup provisioned. */
export async function superuserToken(): Promise<string> {
  return signIn('e2e-superuser@test.local');
}

export type ConsoleAccount = {
  email: string;
  /** Rendered by the Team table as-is; the surname half is unique. */
  name: string;
  surname: string;
  password: string;
};

/**
 * Credentials for a console account a spec is about to create **through the
 * console itself**. Nothing is provisioned here — that is the point, since the
 * creating is what B1 is testing. `createAdminUser` makes the Firebase account,
 * so the address only has to be one no previous run has claimed.
 */
export function uniqueConsoleAccount(): ConsoleAccount {
  const { email, surname } = unique('operator');
  return { email, name: `E2E ${surname}`, surname, password: PASSWORD };
}

// ── Fixtures ──────────────────────────────────────────────────────

export type SeededMother = {
  token: string;
  id: number;
  email: string;
  /** Distinctive surname a spec can search the console's tables for. */
  surname: string;
  /** "E2E <surname>", exactly as the console renders it. */
  displayName: string;
};

/**
 * A mother who can book straight away: registered, with an ID submitted. The
 * platform allows booking at PENDING_REVIEW (upload-then-book), so no admin
 * approval is needed for her to appear in the bookings queue.
 */
export async function seedMother(): Promise<SeededMother> {
  const { email, surname } = unique('mother');
  const phone = uniquePhone();
  const token = await linkPhone(email, await signUp(email), phone);
  const uid = uidOf(token);
  const emailVerificationToken = await proveEmail(email);

  const user = (await call('POST', '/auth/register', token, {
    firstName: 'E2E',
    lastName: surname,
    email,
    emailVerificationToken,
    phone,
    dateOfBirth: '1992-04-01',
    role: 'MOTHER',
    termsAcceptedVersion: 'v1.0',
    latitude: 30.0444,
    longitude: 31.2357,
    address: '1 Test Street, Cairo',
    avatarUrl: storageUrl('avatars', uid, 'e2e-avatar.jpg'),
  })) as { id: number };

  await call('POST', '/auth/id', token, {
    idDocumentType: 'PASSPORT',
    idDocumentFrontUrl: storageUrl('nanny-ids', uid, 'e2e-id-front.jpg'),
  });

  return { token, id: user.id, email, surname, displayName: `E2E ${surname}` };
}

export type SeededNanny = SeededMother & { nannyProfileId: number };

/**
 * A nanny who has registered and submitted an ID, and is waiting to be vetted —
 * what the Nannies tab, filtered to PENDING_REVIEW, exists to act on. Needs no
 * admin token, because registration alone is what puts her in `PENDING_REVIEW`.
 */
export async function seedPendingNanny(): Promise<SeededMother> {
  const { email, surname } = unique('nanny');
  const phone = uniquePhone();
  const token = await linkPhone(email, await signUp(email), phone);
  const uid = uidOf(token);
  const emailVerificationToken = await proveEmail(email);

  const user = (await call('POST', '/auth/register', token, {
    firstName: 'E2E',
    lastName: surname,
    email,
    emailVerificationToken,
    phone,
    dateOfBirth: '1995-06-15',
    role: 'NANNY',
    termsAcceptedVersion: 'v1.0',
    latitude: 30.0444,
    longitude: 31.2357,
    address: '2 Test Street, Cairo',
    idDocumentType: 'PASSPORT',
    idDocumentFrontUrl: storageUrl('nanny-ids', uid, 'e2e-id-front.jpg'),
    avatarUrl: storageUrl('avatars', uid, 'e2e-avatar.jpg'),
    bio: 'Seeded for the admin E2E suite.',
    yearsOfExperience: 5,
    availabilityType: 'FULL_TIME',
    ageRanges: ['0-1', '1-3'],
    schedule: { '1': { available: true, startTime: '08:00', endTime: '18:00' } },
  })) as { id: number };

  return { token, id: user.id, email, surname, displayName: `E2E ${surname}` };
}

/** A registered, admin-approved nanny — the only kind that can claim a booking. */
export async function seedApprovedNanny(adminToken: string): Promise<SeededNanny> {
  const { email, surname } = unique('nanny');
  const phone = uniquePhone();
  const token = await linkPhone(email, await signUp(email), phone);
  const uid = uidOf(token);
  const emailVerificationToken = await proveEmail(email);

  const user = (await call('POST', '/auth/register', token, {
    firstName: 'E2E',
    lastName: surname,
    email,
    emailVerificationToken,
    phone,
    dateOfBirth: '1995-06-15',
    role: 'NANNY',
    termsAcceptedVersion: 'v1.0',
    latitude: 30.0444,
    longitude: 31.2357,
    address: '2 Test Street, Cairo',
    idDocumentType: 'PASSPORT',
    idDocumentFrontUrl: storageUrl('nanny-ids', uid, 'e2e-id-front.jpg'),
    avatarUrl: storageUrl('avatars', uid, 'e2e-avatar.jpg'),
    bio: 'Seeded for the admin E2E suite.',
    yearsOfExperience: 5,
    availabilityType: 'FULL_TIME',
    ageRanges: ['0-1', '1-3'],
    schedule: { '1': { available: true, startTime: '08:00', endTime: '18:00' } },
  })) as { id: number };

  // The approve route takes the *profile* id, which registration does not
  // return — look it up through the console's own list endpoint.
  const nannies = (await call('GET', '/admin/nannies?limit=50', adminToken)) as Array<{
    id: number;
    email: string;
  }>;
  const profile = nannies.find((row) => row.email === email);
  if (!profile) throw new Error(`Seeded nanny ${email} is missing from /admin/nannies.`);

  await call('POST', `/admin/nannies/${profile.id}/approve`, adminToken);

  return {
    token,
    id: user.id,
    email,
    surname,
    displayName: `E2E ${surname}`,
    nannyProfileId: profile.id,
  };
}

/** Wall-clock `daysAhead` days from now at `hour`, in the offset-free format the API expects. */
function wallClockAhead(hour: number, daysAhead: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return `${date.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00:00`;
}

export type SeededBooking = {
  id: number;
  totalAmount: number;
  mother: SeededMother;
};

/**
 * An unclaimed PENDING booking — what an admin sees at the top of the queue.
 * Returns the mother too, since specs locate the row by her name.
 */
export async function seedPendingBooking(
  options: {
    startHour?: number;
    durationHours?: number;
    mother?: SeededMother;
    /**
     * Days from today. Defaults to tomorrow; raise it to give one mother
     * several bookings that cannot overlap, which is the cheap way to fill a
     * list without paying for an account per row.
     */
    daysAhead?: number;
  } = {},
): Promise<SeededBooking> {
  const { startHour = 10, durationHours = 4, daysAhead = 1 } = options;
  const mother = options.mother ?? (await seedMother());

  // Booked at the address she registered with — what the app's picker
  // preselects. Registration made it her default, so it is the first row.
  const addresses = (await call('GET', '/addresses', mother.token)) as Array<{ id: number }>;
  const home = addresses[0];
  if (!home) throw new Error(`Seeded mother ${mother.email} has no address to book at.`);

  const booking = (await call('POST', '/bookings', mother.token, {
    startTime: wallClockAhead(startHour, daysAhead),
    endTime: wallClockAhead(startHour + durationHours, daysAhead),
    children: [{ name: 'E2E Child', ageYears: 3, allergies: null }],
    addressId: home.id,
  })) as { id: number; totalAmount: number };

  return { id: booking.id, totalAmount: booking.totalAmount, mother };
}

/**
 * A CONFIRMED, fully-paid booking: a nanny claims the request (which is what
 * makes it payable) and the mother pays with the approved test card on the
 * hosted checkout. The Paymob fake or the sandbox then delivers the signed
 * webhook, which the backend verifies for real.
 */
export async function seedPaidBooking(
  adminToken: string,
  options: { startHour?: number; durationHours?: number } = {},
): Promise<SeededBooking & { nanny: SeededNanny }> {
  const nanny = await seedApprovedNanny(adminToken);
  const booking = await seedPendingBooking(options);

  await call('POST', `/bookings/${booking.id}/accept`, nanny.token);

  const session = (await call('POST', `/bookings/${booking.id}/pay/paymob`, booking.mother.token, {
    method: 'CARD',
  })) as { clientSecret: string; publicKey: string };

  await payThroughCheckout(session);
  await waitForBookingStatus(booking.id, booking.mother.token, 'CONFIRMED');

  return { ...booking, nanny };
}

/**
 * A browser of its own for paying, apart from the one the spec drives. It is
 * launched on first use, and Playwright closes it with the worker.
 */
let checkoutBrowser: Browser | null = null;

/**
 * Pays the session's hosted checkout with the approved test card, as the
 * mother would in the app's WebView. The same page and the same card work
 * against the fake and Paymob's sandbox; nothing here posts a webhook.
 */
async function payThroughCheckout(session: { clientSecret: string; publicKey: string }): Promise<void> {
  checkoutBrowser ??= await chromium.launch();
  const context = await checkoutContext(checkoutBrowser);
  try {
    const result = await payCheckout(await context.newPage(), {
      origin: PAYMOB.checkoutOrigin,
      publicKey: session.publicKey,
      clientSecret: session.clientSecret,
    });
    if (!result.success) {
      throw new Error(`The checkout did not succeed (PAYMOB_MODE=${PAYMOB.mode}): ${result.returnUrl}`);
    }
  } finally {
    await context.close();
  }
}

/**
 * Waits for the webhook to land. The fake delivers it before redirecting, but
 * Paymob races the two, so the redirect alone does not mean the booking moved.
 */
async function waitForBookingStatus(bookingId: number, token: string, status: string): Promise<void> {
  const deadline = Date.now() + 60_000;
  for (;;) {
    const booking = (await call('GET', `/bookings/${bookingId}`, token)) as { status: string };
    if (booking.status === status) return;
    if (Date.now() > deadline) {
      throw new Error(`Booking ${bookingId} is ${booking.status}, not ${status}, a minute after paying.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
}

// ── Read-back helpers (assert on the API, not just the screen) ─────

export type AdminBookingMoney = {
  status: string;
  totalAmount: number;
  /** Captured minus refunded, across every payment on the booking. */
  amountPaid: number;
  /** What can still be given back: an overpayment, or all she paid on a cancelled booking. */
  refundableAmount: number;
  refundKind: 'OVERPAID' | 'CANCELLED' | null;
  suggestedRefundAmount: number;
  refundFeePercent: number | null;
  cancellationReason: string | null;
};

export async function getBooking(adminToken: string, id: number): Promise<AdminBookingMoney> {
  return (await call('GET', `/admin/bookings/${id}`, adminToken)) as AdminBookingMoney;
}

/** The mother cancels her own booking from the app. */
export async function cancelBookingAsMother(motherToken: string, id: number): Promise<void> {
  await call('POST', `/bookings/${id}/cancel`, motherToken, { reason: 'Plans changed.' });
}

/** Her Care Points balance, as the app's wallet shows it. */
export async function getWalletPoints(motherToken: string): Promise<number> {
  const wallet = (await call('GET', '/rewards/wallet', motherToken)) as { pointsBalance: number };
  return wallet.pointsBalance;
}

// ── Mobile-facing reads (what the app sees after an admin edits a catalogue) ──

type Named = { name: string; isActive?: boolean };

/**
 * The skill catalogue as the mobile app reads it.
 *
 * Deliberately the *public* route rather than the admin one: an admin list
 * would confirm the row was written and nothing more. What matters is that it
 * crossed into the surface a nanny actually picks from, which filters to active
 * rows on the way out.
 */
export async function listAppSkills(token: string): Promise<Named[]> {
  return (await call('GET', '/nanny/skills', token)) as Named[];
}

/** The certification catalogue as the nanny's self-service picker reads it. */
export async function listAppCertifications(token: string): Promise<Named[]> {
  return (await call('GET', '/nanny/certifications', token)) as Named[];
}

/** The package catalogue a mother is offered. */
export async function listAppPackages(token: string): Promise<Named[]> {
  return (await call('GET', '/packages', token)) as Named[];
}

export type AppBookingOptions = {
  bookingWindowStartHour: number;
  bookingWindowEndHour: number;
  minBookingHours: number;
  maxBookingHours: number;
  minAdvanceBookingHours: number;
  cancellationWindowHours: number;
  cancellationFeePercent: number;
};

export type AppFaq = { items: Array<{ question: string; answer: string }> };

/** The FAQ as the app's Help & Support screen reads it. */
export async function getAppSupportFaq(token: string): Promise<AppFaq> {
  return (await call('GET', '/support/faq', token)) as AppFaq;
}

/** Restores the FAQ over HTTP — for a spec's cleanup, never its assertion. */
export async function setSupportFaqAsAdmin(adminToken: string, faq: AppFaq): Promise<void> {
  await call('PUT', '/admin/support-faq', adminToken, faq);
}

export type AppLegalDocument = {
  key: 'terms' | 'privacy';
  title: string;
  body: string;
  updatedAt: string | null;
};

/** A legal document as the app reads it: signed out, so no token. */
export async function getAppLegalDocument(key: 'terms' | 'privacy'): Promise<AppLegalDocument> {
  const response = await fetch(`${API_BASE_URL}/legal/${key}`);
  const payload = (await response.json()) as { data?: AppLegalDocument; error?: string };
  if (!response.ok || !payload.data) {
    throw new Error(`GET /legal/${key} → ${response.status} ${payload.error ?? ''}`);
  }
  return payload.data;
}

/** Restores a legal document over HTTP — for a spec's cleanup, never its assertion. */
export async function setLegalDocumentAsAdmin(
  adminToken: string,
  key: 'terms' | 'privacy',
  doc: { title: string; body: string },
): Promise<void> {
  await call('PUT', `/admin/legal-documents/${key}`, adminToken, doc);
}

/** The booking rules the app's date picker is built from. */
export async function getAppBookingOptions(token: string): Promise<AppBookingOptions> {
  return (await call('GET', '/bookings/options', token)) as AppBookingOptions;
}

/**
 * What the endpoint actually returns — the discount alone. The final figure is
 * the app's subtraction, not the server's, so there is no `finalAmount` here.
 */
export type PromoValidation = { discountAmount: number };

/** Applies a promo code exactly as the checkout screen does. */
export async function validateAppPromo(
  motherToken: string,
  code: string,
  subtotal: number,
): Promise<PromoValidation> {
  return (await call('POST', '/bookings/validate-promo', motherToken, {
    code,
    subtotal,
  })) as PromoValidation;
}

export type ApprovalSubject = {
  approvalStatus: string;
  rejectionReason: string | null;
};

/**
 * A parent's KYC state, straight from the API.
 *
 * Worth reading back rather than trusting the badge: the console decides an ID
 * queue is "cleared" by re-fetching a filtered list, which would look identical
 * if the row had merely stopped matching the filter for some other reason.
 */
export async function getMotherKyc(adminToken: string, id: number): Promise<ApprovalSubject> {
  return (await call('GET', `/admin/mothers/${id}`, adminToken)) as ApprovalSubject;
}

/** A nanny's approval state, straight from the API — keyed by NannyProfile id. */
export async function getNannyApproval(
  adminToken: string,
  nannyProfileId: number,
): Promise<ApprovalSubject> {
  return (await call('GET', `/admin/nannies/${nannyProfileId}`, adminToken)) as ApprovalSubject;
}

// ── Community moderation (B6) ─────────────────────────────────────
//
// Listings are not their own model: a listing *is* a community post of type
// `marketplace`, written by a mother through the ordinary community API and
// moderated — like every other post type — through `/admin/community/posts`.
// Everything an author or a reader does lives under `/community`, which is
// why these helpers call it rather than anything admin-shaped.

const LISTING_PHOTO = 'https://storage.example.test/e2e-listing.jpg';

export type SeededListing = {
  id: number;
  /** Unique per call — the console's table row is located by it. */
  title: string;
  price: number;
  seller: SeededMother;
};

export type SeededPost = {
  id: number;
  /** Unique per call — the console's table row is located by it. */
  title: string;
  author: SeededMother;
};

/** A Q&A post a mother has just asked: PENDING, so not yet in anybody's feed. */
export async function seedQuestion(
  options: { author?: SeededMother } = {},
): Promise<SeededPost> {
  const author = options.author ?? (await seedMother());
  const { surname } = unique('question');
  const title = `E2E question ${surname}`;

  const post = (await call('POST', '/community/posts', author.token, {
    type: 'qa',
    title,
    body: 'Where do I buy a pram in Cairo? Seeded by the admin E2E suite.',
  })) as { id: number };

  return { id: post.id, title, author };
}

/** An event a mother has just proposed: PENDING, so nobody else can RSVP yet. */
export async function seedEvent(options: { author?: SeededMother } = {}): Promise<SeededPost> {
  const author = options.author ?? (await seedMother());
  const { surname } = unique('event');
  const title = `E2E coffee morning ${surname}`;

  const post = (await call('POST', '/community/posts', author.token, {
    type: 'event',
    title,
    location: 'Maadi Community Hall',
    eventStartsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    maxAttendees: 10,
  })) as { id: number };

  return { id: post.id, title, author };
}

/** A viewer's attempt to RSVP — 404 while the event is unpublished, 200 once live. */
export async function rsvpStatus(viewerToken: string, id: number): Promise<number> {
  return statusOf('POST', `/community/posts/${id}/rsvp`, viewerToken);
}

/**
 * A listing a mother has just posted: `PENDING`, and therefore not yet in
 * anybody's feed. Marketplace posts require at least one photo, so one is
 * supplied as a URL — the mobile app uploads first and posts the URL, and the
 * API only ever sees the second half of that.
 */
export async function seedListing(
  options: { seller?: SeededMother; price?: number } = {},
): Promise<SeededListing> {
  const { price = 1500 } = options;
  const seller = options.seller ?? (await seedMother());
  const { surname } = unique('listing');
  const title = `E2E Stroller ${surname}`;

  const post = (await call('POST', '/community/posts', seller.token, {
    type: 'marketplace',
    title,
    body: 'Barely used. Seeded by the admin E2E suite.',
    price,
    imageUrls: [LISTING_PHOTO],
  })) as { id: number };

  return { id: post.id, title, price, seller };
}

/** Edits a listing as its seller — the "fix and resubmit" half of the flow. */
export async function editListing(
  sellerToken: string,
  id: number,
  patch: { title?: string; body?: string; price?: number },
): Promise<void> {
  await call('PATCH', `/community/posts/${id}`, sellerToken, patch);
}

export type MyPost = {
  id: number;
  title: string | null;
  moderationStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
};

/** The author's own posts, in every moderation state — the "My posts" screen. */
export async function listMyPosts(authorToken: string): Promise<MyPost[]> {
  return (await call('GET', '/community/my-posts?limit=50', authorToken)) as MyPost[];
}

/**
 * Whether a post is visible to somebody who is not its author.
 *
 * Read as a *reader*, never as the author: the feed and the detail route both
 * show an author her own pending and rejected posts, so the same assertion
 * made with the author's token passes before the admin has approved anything.
 * That is the one mistake this flow invites, and the reason this helper takes a
 * token rather than defaulting to the post's own.
 */
export async function postVisibleTo(viewerToken: string, id: number): Promise<boolean> {
  const status = await statusOf('GET', `/community/posts/${id}`, viewerToken);
  if (status === 200) return true;
  if (status === 404) return false;
  throw new Error(`GET /community/posts/${id} answered ${status}, which is neither yes nor no.`);
}

/**
 * Finds a post in the feed the app actually renders for `type`, or returns
 * null.
 *
 * Pages rather than reading the first 50: official listings are pinned above
 * seller ones and the E2E database is never truncated, so page 1 drifts further
 * from "what was just posted" with every run.
 */
export async function findInFeed(
  viewerToken: string,
  type: 'qa' | 'marketplace' | 'event',
  id: number,
): Promise<{ id: number; title: string | null } | null> {
  for (let page = 1; page <= 20; page += 1) {
    const posts = (await call(
      'GET',
      `/community/posts?type=${type}&limit=50&page=${page}`,
      viewerToken,
    )) as Array<{ id: number; title: string | null }>;

    const match = posts.find((post) => post.id === id);
    if (match) return match;
    if (posts.length < 50) return null;
  }
  throw new Error(`Walked 20 pages of the ${type} feed without reaching the end.`);
}

export function findInMarketplaceFeed(viewerToken: string, id: number) {
  return findInFeed(viewerToken, 'marketplace', id);
}

/**
 * A buyer tapping "Contact seller", which creates the conversation if the
 * listing is live and refuses if it is not. Returns the status so a spec can
 * assert either outcome.
 */
export async function contactSeller(
  buyerToken: string,
  id: number,
): Promise<{ status: number; conversationId: number | null }> {
  const { status, payload } = await request('POST', `/community/posts/${id}/contact`, buyerToken);
  const data = payload?.data as { conversation?: { id: number } } | undefined;
  return { status, conversationId: data?.conversation?.id ?? null };
}

/**
 * Moderation decisions made over HTTP, for *setting up* a spec whose subject is
 * some later step — a post that is already live before the console takes it
 * down, or already rejected before the author fixes it. Never used to make the
 * decision a spec is actually about: that one goes through the console.
 */
export async function approvePostAsAdmin(adminToken: string, id: number): Promise<void> {
  await call('POST', `/admin/community/posts/${id}/approve`, adminToken);
}

export async function rejectPostAsAdmin(
  adminToken: string,
  id: number,
  reason: string,
): Promise<void> {
  await call('POST', `/admin/community/posts/${id}/reject`, adminToken, { reason });
}

/**
 * An official ("Sold by Mom's Hub") listing, created over HTTP rather than
 * through the console's New post → Listing form.
 *
 * The form is deliberately not driven: it uploads a photo to Firebase Storage,
 * and the test stack runs an Auth emulator only. Publishing this way exercises
 * the same route the form posts to, and leaves the console half of the flow —
 * the moderation menu, and deleting — to be driven through the UI where it is
 * actually testable.
 */
export async function seedOfficialListing(adminToken: string): Promise<{ id: number; title: string }> {
  const { surname } = unique('official');
  const title = `Mom's Hub Cot ${surname}`;

  const listing = (await call('POST', '/admin/community/official-posts', adminToken, {
    type: 'marketplace',
    title,
    body: "Sold by Mom's Hub. Seeded by the admin E2E suite.",
    price: 2400,
    imageUrls: [LISTING_PHOTO],
    contactPhone: uniquePhone(),
    tags: [],
  })) as { id: number };

  return { id: listing.id, title };
}
