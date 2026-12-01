import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import ConfirmDialogHost from '@mobile/components/ConfirmDialogHost';
import E2eGooglePickerHost from '@mobile/components/E2eGooglePickerHost';
import { useFonts } from 'expo-font';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import * as SplashScreen from 'expo-splash-screen';

import {
  clearUserQueries,
  queryClient,
  bindFocusManager,
  bindOnlineManager,
  subscribeAppActive,
} from '@mobile/lib/queryClient';
import { subscribeIsOffline } from '@mobile/lib/network';
import OfflineGate from '@mobile/components/OfflineGate';
import SplashIntro from '@mobile/components/SplashIntro';
import UpdateGate from '@mobile/components/UpdateGate';
import { auth } from '@mobile/lib/firebase';
import { isAuthEmulator } from '@mobile/lib/socialAuth';
import { useAuthStore } from '@mobile/store/authStore';
import { useGuestStore } from '@mobile/store/guestStore';
import { useMe } from '@mobile/hooks/useMe';
import { useAppOpenPing } from '@mobile/hooks/useAppOpenPing';
import { usePushNotifications } from '@mobile/hooks/usePushNotifications';

SplashScreen.preventAutoHideAsync();

// Let React Query pause/resume on real device connectivity rather than
// `navigator.onLine`. Module level: once per app process, before any query.
bindOnlineManager(subscribeIsOffline);
// …and treat the app returning to the foreground as focus, so stale data on a
// still-mounted screen (the wallet on the Account tab) refetches by itself.
bindFocusManager(subscribeAppActive);

/**
 * Side-effect-only component that fetches the application user profile
 * from the backend whenever a Firebase user is signed in, and records app
 * opens (`useAppOpenPing`). Lives inside
 * QueryClientProvider so it can use React Query.
 */
function ProfileLoader() {
  useMe();
  usePushNotifications();
  useAppOpenPing();
  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  const isHydrating = useAuthStore((s) => s.isHydrating);

  // Subscribe to Firebase auth state changes for the whole app lifecycle.
  useEffect(() => {
    let lastUid: string | null | undefined;
    const unsubscribe = auth().onAuthStateChanged((user) => {
      // Safety net: if the signed-in account changes (or signs out), wipe all
      // cached server data so a new session can never read the previous
      // user's queries — even if a sign-out path forgot to clear them.
      if (lastUid !== undefined && lastUid !== (user?.uid ?? null)) {
        clearUserQueries();
      }
      lastUid = user?.uid ?? null;
      // Signing in (from the register prompt or anywhere else) always ends
      // guest browsing — the role-based router takes over from here.
      if (user) useGuestStore.getState().exitGuestMode();
      useAuthStore.getState().setUser(user);
      useAuthStore.getState().markHydrated();
    });
    return unsubscribe;
  }, []);

  // Keep the splash up until fonts are loaded AND we've received the first
  // auth state callback — prevents a flash of the auth stack for signed-in
  // users on cold launch.
  useEffect(() => {
    if (fontsLoaded && !isHydrating) SplashScreen.hideAsync();
  }, [fontsLoaded, isHydrating]);

  if (!fontsLoaded || isHydrating) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="auto" />
        <ProfileLoader />
        <Stack screenOptions={{ headerShown: false }} />
        {/* Global confirmation dialog — mounted at the root so every area of
            the app (parent, nanny, auth) gets the same themed popup. */}
        <ConfirmDialogHost />
        {/* E2E only: stands in for Google's account sheet against the Auth
            emulator. Never mounted in a real build. */}
        {isAuthEmulator() && <E2eGooglePickerHost />}
        {/* Force-update blocker / optional update prompt (renders nothing while current). */}
        <UpdateGate />
        {/* Full-screen "you're offline" overlay — covers every area of the app
            while the device has no connection and lifts by itself. */}
        <OfflineGate />
        {/* Launch intro: takes over from the native splash (hidden in the same
            commit, below) and fades into the app. Last, so it sits on top. */}
        <SplashIntro />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
