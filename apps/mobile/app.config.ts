import type { ExpoConfig } from 'expo/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Keep in sync with src/constants/app.ts — Expo config cannot import from src/. */
const APP_NAME = "Mom's Hub";

// Google Maps key for react-native-maps (Android + iOS). Injected from the
// environment only — never hardcode it in the repo. Set GOOGLE_MAPS_API_KEY
// locally (.env, untracked) and as an EAS secret for builds.
const GOOGLE_MAPS_API_KEY = process.env['GOOGLE_MAPS_API_KEY'] ?? '';

// Google Places / Geocoding key for registration location autocomplete +
// reverse geocoding. Falls back to the Maps key so a single key with Places +
// Geocoding APIs enabled works without a second env var.
const GOOGLE_PLACES_API_KEY =
  process.env['GOOGLE_PLACES_API_KEY'] ?? GOOGLE_MAPS_API_KEY;

/**
 * The OAuth "web" client Firebase created when Google sign-in was enabled.
 * Native Google Sign-In needs it as `webClientId` to mint an ID token that
 * Firebase accepts. Read from google-services.json rather than copied, so it
 * can never drift from the file Firebase issues.
 */
function readGoogleWebClientId(): string {
  type GoogleServices = {
    client?: { oauth_client?: { client_id: string; client_type: number }[] }[];
  };
  const file = JSON.parse(
    readFileSync(join(__dirname, 'google-services.json'), 'utf8'),
  ) as GoogleServices;
  const web = file.client
    ?.flatMap((c) => c.oauth_client ?? [])
    .find((o) => o.client_type === 3);
  if (!web) {
    throw new Error(
      'google-services.json has no web OAuth client (client_type 3). ' +
        'Re-download it from Firebase after enabling Google sign-in.',
    );
  }
  return web.client_id;
}

const GOOGLE_WEB_CLIENT_ID = readGoogleWebClientId();

const config: ExpoConfig = {
  name: APP_NAME,  slug: 'nanny-app',
  scheme: 'nanny-app',
  version: '1.0.2',
  orientation: 'portrait',
  icon: './assets/icon.png',
  // The native splash is the mark alone; SplashIntro (app/_layout.tsx) takes
  // over from it pixel for pixel and brings in the wordmark. Both draw the same
  // 1024 canvas at Expo's 200dp splash size, centred — change one, change both.
  splash: {
    image: './assets/splash-mark.png',
    resizeMode: 'contain',
    // colors.background (the blush page), so the splash hands over seamlessly.
    backgroundColor: '#fdf2f6',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.nannyapp.mobile',
    googleServicesFile: "./GoogleService-Info.plist",
    // Sign in with Apple capability. EAS enables it on the App ID at build
    // time. Apple is offered on iOS only — see lib/socialAuth.ts.
    usesAppleSignIn: true,
    // Standard HTTPS/Firebase only — exempt encryption. Setting this stops
    // TestFlight/App Store Connect asking the export-compliance question on
    // every build.
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // Firebase phone auth verifies the app on iOS with a SILENT background
      // push (not the reCAPTCHA web flow). That silent push only arrives if the
      // app declares the remote-notification background mode AND carries the
      // aps-environment entitlement (below). Without these, iOS can't deliver
      // the verification push and Firebase falls back to reCAPTCHA — which then
      // can't complete because the redirect scheme isn't wired for it.
      UIBackgroundModes: ['remote-notification'],
    },
    // Push Notifications capability. Required for the FCM token AND for Firebase
    // phone auth's silent app-verification push. 'production' is the APNs
    // environment TestFlight / App Store builds use; EAS enables the matching
    // capability on the App ID and regenerates the provisioning profile.
    entitlements: {
      'aps-environment': 'production',
    },
    // Deliberately no `config.googleMapsApiKey` here. Setting it pulls in the
    // react-native-google-maps pod, which cannot build under the framework
    // linkage Firebase requires (react-native-maps#4868, #5742 -- unresolved
    // upstream). Nothing is lost: no screen passes PROVIDER_GOOGLE, so
    // react-native-maps already renders Apple Maps on iOS and the pod was
    // being compiled but never used. Android still uses Google Maps below.
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#ffffff',
    },
    package: 'com.nannyapp.mobile',
    googleServicesFile: "./google-services.json",
    permissions: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'],
    config: {
      googleMaps: {
        apiKey: GOOGLE_MAPS_API_KEY,
      },
    },
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    ['expo-location', { locationAlwaysAndWhenInUsePermission: `${APP_NAME} needs your location to find nearby nannies.` }],
    "@react-native-firebase/app",
    "@react-native-firebase/auth",
    "@react-native-firebase/messaging",
    // Native Google account picker. No options: with ios.googleServicesFile
    // set, the plugin reads REVERSED_CLIENT_ID from the plist itself.
    '@react-native-google-signin/google-signin',
    'expo-apple-authentication',
    // Android draws the date/time dialogs from the native theme, not from JS,
    // so they carry the brand here (colors.primaryDark): header, selected day,
    // CANCEL/OK. Takes effect in the next native build.
    [
      '@react-native-community/datetimepicker',
      {
        android: {
          datePicker: { colorAccent: { light: '#cf2657' } },
          timePicker: {
            headerBackground: { light: '#cf2657' },
            numbersSelectorColor: { light: '#cf2657' },
          },
        },
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: `${APP_NAME} needs access to your photos so you can set a profile picture or attach evidence to care log entries.`,
        cameraPermission: `${APP_NAME} needs access to your camera so you can attach photo evidence to care log entries.`,
      },
    ],
    // Firebase's Swift pods cannot be integrated as static libraries, so iOS
    // needs framework linkage. This and withIosFirebasePods are two halves of
    // one fix and must stay together -- see that plugin for the full story.
    // android.minSdkVersion 26: react-native-vlc-media-player (live camera
    // monitor) declares minSdk 26, and the manifest merger refuses to build an
    // app whose floor (Expo's default 24) is lower than a library's. Raising it
    // drops Android 7.x — required to ship VLC, which has no lower-floor release.
    ['expo-build-properties', { android: { minSdkVersion: 26 }, ios: { useFrameworks: 'static' } }],
    './plugins/withIosFirebasePods',
    // Shows the image of an announcement push on iPhones (Android does it
    // natively). Adds a Notification Service Extension target; see the plugin.
    './plugins/withIosNotificationServiceExtension',
    // RTSP playback for the parent's live camera monitor. libVLC handles RTSP
    // on both platforms; AVPlayer (expo-video/react-native-video) cannot play
    // RTSP on iOS at all, which is why this is a native module rather than a
    // JS-only addition. Requires a fresh dev/EAS build — it will not arrive
    // over an OTA update.
    'react-native-vlc-media-player',
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    // Production / fallback URL. In dev, api.ts derives the host from Metro's
    // hostUri so it stays in sync with the IP printed at startup.
    apiBaseUrl: process.env['API_BASE_URL'] ?? 'https://backend-beige-nine-55.vercel.app',
    currencyCode: process.env['CURRENCY_CODE'] ?? 'EGP',
    // Whether this build carries a Google Maps key — read by src/lib/maps.ts.
    // The key itself lives in android.config, which Expo strips from the
    // runtime config, so the app can't look for it there.
    googleMapsEnabled: GOOGLE_MAPS_API_KEY.trim().length > 0,
    // Google Places / Geocoding key — read by src/lib/googlePlaces.ts.
    googlePlacesApiKey: GOOGLE_PLACES_API_KEY,
    // Web OAuth client id for native Google Sign-In — read by lib/socialAuth.ts.
    googleWebClientId: GOOGLE_WEB_CLIENT_ID,
    // No Firebase client credentials here. Auth, Storage and Messaging are all
    // @react-native-firebase modules, which auto-initialize from
    // google-services.json (Android) / GoogleService-Info.plist (iOS) — the
    // project, app id and storage bucket come from those files. The JS SDK's
    // config block that used to live here fed a second Firebase app that had no
    // signed-in user, which is what broke every upload; see src/lib/storage.ts.
    //
    // Points native Auth at the local Auth emulator for end-to-end tests. Unset
    // in every real build, in which case lib/firebase.ts leaves auth alone. From
    // an Android emulator the host machine is 10.0.2.2, so this is typically
    // FIREBASE_AUTH_EMULATOR_HOST=10.0.2.2:9099.
    firebaseAuthEmulatorHost: process.env['FIREBASE_AUTH_EMULATOR_HOST'] ?? '',
    // Points native Storage at the local Storage emulator for end-to-end tests
    // (nanny ID/avatar uploads, marketplace listing photos). Empty in every real
    // build, in which case lib/storage.ts leaves Storage alone. From an Android
    // emulator the host is 10.0.2.2, so this is typically
    // FIREBASE_STORAGE_EMULATOR_HOST=10.0.2.2:9199. Doubles as the E2E flag the
    // photo-picker affordance keys off (lib/e2eImage.ts).
    firebaseStorageEmulatorHost: process.env['FIREBASE_STORAGE_EMULATOR_HOST'] ?? '',
    // Lets native phone auth skip app verification (Play Integrity, or the
    // reCAPTCHA page it falls back to) for the live-Firebase E2E suite, whose
    // Android emulator cannot pass either. Firebase honours it only for the
    // console's fictional test numbers. False in every real build, in which case
    // lib/firebase.ts leaves verification alone; only `e2e:metro:live` sets
    // FIREBASE_APP_VERIFICATION_DISABLED_FOR_TESTING=true.
    firebaseAppVerificationDisabledForTesting:
      process.env['FIREBASE_APP_VERIFICATION_DISABLED_FOR_TESTING'] === 'true',
    // Where the Paymob checkout WebView loads from. Empty in every real build,
    // in which case paymobCheckout.ts uses Paymob's own host. End-to-end runs
    // set it to the local Paymob fake — from an Android emulator the host
    // machine is 10.0.2.2, so typically PAYMOB_CHECKOUT_ORIGIN=http://10.0.2.2:4010.
    paymobCheckoutOrigin: process.env['PAYMOB_CHECKOUT_ORIGIN'] ?? '',
    eas: {
      projectId: '3dc2f181-fc47-4895-bdce-78d2eeeb3564',
      // The notification extension is a second signed bundle; listing it here
      // is how EAS knows to create and use credentials for it.
      build: {
        experimental: {
          ios: {
            appExtensions: [
              {
                targetName: 'NotificationService',
                bundleIdentifier: 'com.nannyapp.mobile.NotificationService',
                entitlements: {},
              },
            ],
          },
        },
      },
    },
  },
};

export default config;
