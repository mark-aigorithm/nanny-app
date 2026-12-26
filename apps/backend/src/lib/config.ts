import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env from the backend package root, regardless of cwd.
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // Firebase Admin credentials. In production these come from the host's
  // environment (on AWS, SSM Parameter Store); in dev they come from .env. The
  // private key is stored with literal `\n` sequences and must be unescaped
  // before passing to the SDK.
  FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID is required'),
  FIREBASE_CLIENT_EMAIL: z.string().email('FIREBASE_CLIENT_EMAIL must be an email'),
  FIREBASE_PRIVATE_KEY: z.string().min(1, 'FIREBASE_PRIVATE_KEY is required'),
  // Firebase Storage bucket that holds uploaded ID documents / photos. Used
  // server-side to delete rejected ID images. Defaults to the app's bucket.
  FIREBASE_STORAGE_BUCKET: z.string().min(1).default('nanny-now-d8518.firebasestorage.app'),
  // Host of a *Storage* emulator (e.g. "10.0.2.2:9199" from an Android
  // emulator), distinct from FIREBASE_AUTH_EMULATOR_HOST above. Set only by
  // the test stack. When present, `lib/storage-url.ts` accepts an upload URL
  // from this host on the object path alone, since an emulator build's
  // download URLs don't carry the real bucket name. Refused below in
  // production so that relaxation can never reach the live bucket.
  // Deliberately NOT named FIREBASE_STORAGE_EMULATOR_HOST: firebase-admin reads
  // that one and would send the backend's own Storage calls (deleting a
  // rejected ID) to the device-side host, where they hang.
  UPLOAD_URL_EMULATOR_HOST: z.string().optional(),

  // Paymob unified (intention) API — all optional; feature enabled only when complete.
  PAYMOB_SECRET_KEY: z.string().optional(),
  PAYMOB_PUBLIC_KEY: z.string().optional(),
  PAYMOB_HMAC_SECRET: z.string().optional(),
  /** Comma-separated Paymob integration IDs, e.g. "4869470" or "123,456" */
  PAYMOB_PAYMENT_METHOD_IDS: z.string().optional(),
  /** e.g. https://accept.paymob.com — region-specific if Paymob gives a different host */
  PAYMOB_API_BASE_URL: z.string().optional(),
  /** Public origin of this API, e.g. https://api.example.com (no trailing slash). Used to build notification_url. */
  PUBLIC_API_URL: z.string().optional(),

  // Where the app's "update" button sends the user. Defaults are the live
  // listings (App Store id from eas.json, Android package from app.config.ts).
  IOS_STORE_URL: z.string().url().default('https://apps.apple.com/app/id6797044436'),
  ANDROID_STORE_URL: z
    .string()
    .url()
    .default('https://play.google.com/store/apps/details?id=com.nannyapp.mobile'),

  // Transactional email — all optional; feature enabled only when a full
  // transport is configured (see buildEmailConfig). Two ways to configure it:
  //  1. Generic SMTP: SMTP_HOST (+ port/user/password/from).
  //  2. Gmail shortcut: GMAIL_USER + GMAIL_APP_PASSWORD — host/port/TLS are
  //     fixed for Gmail, so those two are enough.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  /** "true" forces an implicit-TLS connection; otherwise inferred from the port (465 ⇒ true). */
  SMTP_SECURE: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  /** A Gmail address used as the SMTP account (and default From). */
  GMAIL_USER: z.string().optional(),
  /** A Gmail App Password (not the account password). 16 chars, spaces optional. */
  GMAIL_APP_PASSWORD: z.string().optional(),
  /** Envelope From, e.g. "Mom's Hub <no-reply@example.com>". Defaults to GMAIL_USER when using the Gmail shortcut. */
  EMAIL_FROM: z.string().optional(),

  // The manual release-test checklist behind the console's public /qa page.
  // Off unless explicitly turned on: its endpoints are unauthenticated by
  // design, so an environment that is not running a release test should not
  // expose them at all. Set to "true" for the duration of the test round.
  QA_CHECKLIST_ENABLED: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase() === 'true'),

  // Recording the business team's proposed changes to the cancellation table on
  // the console's public /cancellation-flows page. Off unless turned on, for the same reason
  // as the QA checklist: its endpoints are unauthenticated by design. Set to
  // "true" while the policy is being decided.
  CANCELLATION_POLICY_BOARD_ENABLED: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase() === 'true'),

  // The live-Firebase E2E harness. Off unless explicitly turned on: its
  // endpoints are unauthenticated and they delete Firebase accounts.
  E2E_LIVE_AUTH_ENABLED: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase() === 'true'),
  // Web API key of the Firebase project, used only to spend an oobCode over
  // the Identity Toolkit REST API from the harness.
  FIREBASE_WEB_API_KEY: z.string().optional(),
});

const parsed = ConfigSchema.safeParse(process.env);
if (!parsed.success) {
  // Print every missing/invalid key so the dev knows exactly what to set.
   
  console.error('[config] Invalid environment:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration. See errors above.');
}

const raw = parsed.data;

// The path-only upload-ownership relaxation (see storage-url.ts) must be
// impossible in production, however this got set — a stray env var must not
// quietly loosen the check against the live bucket.
if (raw.NODE_ENV === 'production' && raw.UPLOAD_URL_EMULATOR_HOST) {
  throw new Error(
    'UPLOAD_URL_EMULATOR_HOST must not be set in production — it relaxes the upload-URL ownership check to path-only matching.',
  );
}

function buildPaymobConfig():
  | { enabled: false }
  | {
      enabled: true;
      secretKey: string;
      publicKey: string;
      hmacSecret: string;
      paymentMethodIds: number[];
      apiBaseUrl: string;
      publicApiUrl: string;
    } {
  const secretKey = raw.PAYMOB_SECRET_KEY?.trim();
  const publicKey = raw.PAYMOB_PUBLIC_KEY?.trim();
  const hmacSecret = raw.PAYMOB_HMAC_SECRET?.trim();
  const idsRaw = raw.PAYMOB_PAYMENT_METHOD_IDS?.trim();
  const publicApiUrl = raw.PUBLIC_API_URL?.trim().replace(/\/$/, '') ?? '';

  if (!secretKey || !publicKey || !hmacSecret || !idsRaw || !publicApiUrl) {
    return { enabled: false };
  }

  const paymentMethodIds = idsRaw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (paymentMethodIds.length === 0) {
    return { enabled: false };
  }

  const apiBaseUrl = (raw.PAYMOB_API_BASE_URL?.trim().replace(/\/$/, '') || 'https://accept.paymob.com');

  return {
    enabled: true,
    secretKey,
    publicKey,
    hmacSecret,
    paymentMethodIds,
    apiBaseUrl,
    publicApiUrl,
  };
}

function buildEmailConfig():
  | { enabled: false }
  | {
      enabled: true;
      host: string;
      port: number;
      secure: boolean;
      user: string;
      pass: string;
      from: string;
    } {
  const from = raw.EMAIL_FROM?.trim();

  // 1. Generic SMTP takes precedence when a host is given.
  const host = raw.SMTP_HOST?.trim();
  if (host) {
    const user = raw.SMTP_USER?.trim();
    const pass = raw.SMTP_PASSWORD?.trim();
    const port = raw.SMTP_PORT;
    // A no-op until every piece is present, so an unconfigured environment
    // silently skips sending rather than crashing at startup.
    if (!user || !pass || !from || !port) {
      return { enabled: false };
    }
    // Explicit SMTP_SECURE wins; otherwise implicit TLS is the standard for 465.
    const secure =
      raw.SMTP_SECURE?.trim() ? raw.SMTP_SECURE.trim().toLowerCase() === 'true' : port === 465;
    return { enabled: true, host, port, secure, user, pass, from };
  }

  // 2. Gmail shortcut: the account + App Password is all that's needed — Gmail's
  // host, port and implicit TLS are fixed. From defaults to the Gmail address.
  const gmailUser = raw.GMAIL_USER?.trim();
  const gmailPass = raw.GMAIL_APP_PASSWORD?.trim().replace(/\s+/g, '');
  if (gmailUser && gmailPass) {
    return {
      enabled: true,
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: gmailUser,
      pass: gmailPass,
      from: from || `Mom's Hub <${gmailUser}>`,
    };
  }

  return { enabled: false };
}

export const config = {
  nodeEnv: raw.NODE_ENV,
  port: raw.PORT,
  databaseUrl: raw.DATABASE_URL,
  storeUrls: { ios: raw.IOS_STORE_URL, android: raw.ANDROID_STORE_URL },
  firebase: {
    projectId: raw.FIREBASE_PROJECT_ID,
    clientEmail: raw.FIREBASE_CLIENT_EMAIL,
    // Convert literal `\n` sequences (as stored in .env / Secrets Manager)
    // into real newlines for the Firebase SDK.
    privateKey: raw.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    storageBucket: raw.FIREBASE_STORAGE_BUCKET,
    storageEmulatorHost: raw.UPLOAD_URL_EMULATOR_HOST,
    webApiKey: raw.FIREBASE_WEB_API_KEY ?? '',
  },
  paymob: buildPaymobConfig(),
  email: buildEmailConfig(),
  qaChecklistEnabled: raw.QA_CHECKLIST_ENABLED,
  cancellationPolicyBoardEnabled: raw.CANCELLATION_POLICY_BOARD_ENABLED,
  e2eLiveAuthEnabled: raw.E2E_LIVE_AUTH_ENABLED,
} as const;

export type Config = typeof config;
