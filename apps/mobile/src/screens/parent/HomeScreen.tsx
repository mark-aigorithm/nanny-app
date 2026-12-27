import React, { useCallback } from 'react';
import { View, ScrollView, RefreshControl, Image } from 'react-native';
import { Text } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import CampaignCarousel from '@mobile/components/CampaignCarousel';
import ParentTabHeader from '@mobile/components/ParentTabHeader';
import ParentActiveBookingCard from '@mobile/components/ParentActiveBookingCard';
import { Button, FadeInView, PressableScale, ScreenContainer } from '@mobile/components/ui';
import { APP_NAME } from '@mobile/constants';
import { useGuestGate } from '@mobile/hooks/useGuestGate';
import { useIdGate } from '@mobile/hooks/useIdGate';
import { useRefreshScreenByUser } from '@mobile/hooks/useRefreshByUser';
import { useFloatingNavClearance } from '@mobile/hooks/useBottomInset';
import { usePendingPromoStore } from '@mobile/store/pendingPromoStore';
import { useUserProfileStore } from '@mobile/store/userProfileStore';
import { colors, spacing } from '@mobile/theme';
import heroPhoto from '../../../assets/home-hero.jpg';
import { styles } from './styles/home-screen.styles';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

// Everything the app offers besides booking, one row each. Packages is a way
// to pay for booking, not a service, so it stays in the booking flow.
const SERVICES: {
  key: 'community' | 'marketplace' | 'events' | 'carePoints' | 'invite';
  title: string;
  description: string;
  icon: IoniconName;
}[] = [
  { key: 'community', title: 'Community', description: 'Ask other mothers', icon: 'people-outline' },
  {
    key: 'marketplace',
    title: 'Marketplace',
    description: 'Buy and sell baby gear',
    icon: 'storefront-outline',
  },
  { key: 'events', title: 'Events', description: 'Find playdates nearby', icon: 'calendar-outline' },
  {
    key: 'carePoints',
    title: 'Care Points',
    description: 'View balance and rewards',
    icon: 'ribbon-outline',
  },
  {
    key: 'invite',
    title: 'Invite a friend',
    description: 'You each get a discount',
    icon: 'gift-outline',
  },
];

export default function HomeScreen() {
  const navClearance = useFloatingNavClearance();
  const router = useRouter();
  const { isGuest, gate } = useGuestGate();
  const { gate: idGate } = useIdGate();
  const clearPendingPromo = usePendingPromoStore((s) => s.clear);
  const firstName = useUserProfileStore((s) => s.profile?.firstName);

  // Home's data lives in its cards (the live order, the campaigns, the
  // header's unread count), each with its own query — a pull refetches them all.
  const { isRefreshingByUser, refreshByUser } = useRefreshScreenByUser();

  // A promo code from an abandoned campaign tap must never leak into a later,
  // unrelated booking. The date picker clears it when it is backed out of, and
  // the Services hub clears it before a plain booking; this is the backstop for
  // any other way back to Home. The happy path (campaign → Step 1) never re-focuses
  // Home in between, so Step 1 still reads the code before this can run.
  useFocusEffect(
    useCallback(() => {
      clearPendingPromo();
    }, [clearPendingPromo]),
  );

  // Request care (broadcast to all available nannies). Guests are prompted to
  // register; signed-in mothers are then asked for an ID if they have none on
  // file (upload-then-book). A verified email needs no gate — registration
  // proves one, and an account without one never reaches the app.
  const openBooking = gate(
    idGate(() => router.push('/(parent)/book/booking-date-picker')),
    'Create your free account to book trusted, vetted nannies.',
  );

  // Community, Marketplace and Events are one screen with a filter each (as on
  // the Services tab); Care Points and referrals belong to an account.
  const serviceHandler = (key: (typeof SERVICES)[number]['key']) => {
    switch (key) {
      case 'community':
        return () =>
          router.push({ pathname: '/(parent)/(tabs)/community', params: { filter: 'All posts' } });
      case 'marketplace':
        return () =>
          router.push({ pathname: '/(parent)/(tabs)/community', params: { filter: 'Marketplace' } });
      case 'events':
        return () =>
          router.push({ pathname: '/(parent)/(tabs)/community', params: { filter: 'Events' } });
      case 'carePoints':
        return gate(
          () => router.push('/(parent)/rewards' as never),
          'Create your free account to earn Care Points.',
        );
      case 'invite':
        return gate(
          () => router.push('/(parent)/refer-a-friend' as never),
          'Create your free account to invite friends.',
        );
    }
  };

  return (
    <ScreenContainer useSafeArea={false}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: navClearance + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshingByUser}
            onRefresh={refreshByUser}
            tintColor={colors.primaryDark}
          />
        }
      >
        {!isGuest && firstName ? <Text style={styles.greeting}>Hi, {firstName}</Text> : null}

        {/* Live order: finding a nanny / pay now / upcoming / in progress.
            Guests have no bookings — they get the welcome card instead. */}
        {isGuest ? (
          <View style={styles.guestWelcomeCard}>
            <Text style={styles.guestWelcomeTitle}>Welcome to {APP_NAME}</Text>
            <Text style={styles.guestWelcomeBody}>
              You&apos;re browsing as a guest. See how care works, explore the community — then
              create a free account to book a trusted, vetted nanny.
            </Text>
            <Button
              title="Create free account"
              variant="primary"
              fullWidth
              onPress={() => router.push('/(auth)/role-selection')}
            />
          </View>
        ) : (
          <ParentActiveBookingCard />
        )}

        {/* Primary action: the photo card. The whole card books, so the small
            button inside is a visual cue with the same handler. */}
        <FadeInView index={0}>
          <PressableScale
            style={styles.heroCard}
            haptic="tap"
            onPress={openBooking}
            accessibilityRole="button"
            accessibilityLabel="Book a nanny. Care at home, by the hour"
          >
            <View style={styles.heroPhotoWrap}>
              <Image source={heroPhoto} style={styles.heroPhoto} resizeMode="cover" />
              <LinearGradient
                colors={[colors.warmLight, colors.transparent]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.heroPhotoFade}
              />
            </View>
            <View style={styles.heroCopy}>
              <Text style={styles.heroCardTitle}>Care at home</Text>
              <Text style={styles.heroCardSubtitle}>By the hour</Text>
            </View>
            {/* Outside the copy column so it may run over the photo's fade
                instead of wrapping on a narrow phone at large text. */}
            <View style={styles.heroButton}>
              <Button title="Book a nanny" size="sm" fullWidth={false} onPress={openBooking} />
            </View>
          </PressableScale>
        </FadeInView>

        <CampaignCarousel />

        <FadeInView index={1} style={styles.servicesSection}>
          <Text style={styles.sectionTitle}>More services</Text>
          <View style={styles.servicesCard}>
            {SERVICES.map((service, i) => (
              <PressableScale
                key={service.key}
                style={[styles.serviceRow, i < SERVICES.length - 1 && styles.serviceRowDivider]}
                onPress={serviceHandler(service.key)}
                accessibilityRole="button"
                accessibilityLabel={`${service.title}. ${service.description}`}
              >
                <Ionicons name={service.icon} size={26} color={colors.primaryDark} />
                <View style={styles.serviceText}>
                  <Text style={styles.serviceTitle}>{service.title}</Text>
                  <Text style={styles.serviceDescription}>{service.description}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </PressableScale>
            ))}
          </View>
        </FadeInView>
      </ScrollView>

      <ParentTabHeader />
    </ScreenContainer>
  );
}
