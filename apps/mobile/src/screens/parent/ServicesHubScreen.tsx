import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import {
  Button,
  FadeInView,
  IconCircle,
  PressableScale,
  ScreenContainer,
  StackHeader,
} from '@mobile/components/ui';
import { useGuestGate } from '@mobile/hooks/useGuestGate';
import { useIdGate } from '@mobile/hooks/useIdGate';
import { useFloatingNavClearance } from '@mobile/hooks/useBottomInset';
import { useRewardWallet } from '@mobile/hooks/useRewards';
import { colors, spacing } from '@mobile/theme';
import { usePendingPromoStore } from '@mobile/store/pendingPromoStore';
import { styles } from './styles/services-hub-screen.styles';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

// How a booking runs, in the order she lives it. Uber-style: she never picks
// a nanny, so the middle step is ours.
const BOOKING_STEPS = ['Request', 'We match', 'Pay & relax'] as const;

// The community side of the app: one screen with a filter per service, so each
// row names the filter it opens.
const COMMUNITY_SERVICES: {
  filter: 'All posts' | 'Marketplace' | 'Events';
  title: string;
  description: string;
  icon: IoniconName;
}[] = [
  {
    filter: 'All posts',
    title: 'Community',
    description: 'Ask questions and swap tips with other mothers',
    icon: 'people-outline',
  },
  {
    filter: 'Marketplace',
    title: 'Marketplace',
    description: 'Buy and sell baby things with mothers nearby',
    icon: 'storefront-outline',
  },
  {
    filter: 'Events',
    title: 'Events',
    description: 'Playdates and meetups for you and the kids',
    icon: 'calendar-outline',
  },
];

/**
 * The Services tab: every service Mom's Hub offers. Booking care leads as the
 * one big action; the community services and Care Points follow as grouped
 * lists, each with a line saying what it is. Packages are not a service (they
 * are a way to pay for booking), so they live in the Account wallet.
 */
export default function ServicesHubScreen() {
  const navClearance = useFloatingNavClearance();
  const router = useRouter();
  const { isGuest, gate } = useGuestGate();
  const { gate: idGate } = useIdGate();
  const { data: rewardWallet } = useRewardWallet(!isGuest);

  // Guest → ID, outermost first: register before anything, then the government
  // ID. A verified email needs no gate — registration proves one.
  const openBooking = gate(
    idGate(() => {
      // A plain booking carries no code, whatever an abandoned promo tap left.
      usePendingPromoStore.getState().clear();
      router.push('/(parent)/book/booking-date-picker');
    }),
    'Create your free account to book trusted, vetted nannies.',
  );

  const openCarePoints = gate(
    () => router.push('/(parent)/rewards' as never),
    'Create your free account to earn Care Points.',
  );

  const pointsLabel = rewardWallet ? `${rewardWallet.pointsBalance.toLocaleString()} pts` : null;

  return (
    <ScreenContainer useSafeArea={false}>
      <StackHeader title="Services" showBackButton={false} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: navClearance + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Booking care: the one big action, with how it works said once. */}
        <FadeInView index={0} style={styles.bookingCard}>
          <View style={styles.bookingText}>
            <Text style={styles.bookingTitle}>Care at home, by the hour</Text>
            <Text style={styles.bookingBody}>
              One request reaches every available nanny. The first to accept is yours.
            </Text>
          </View>
          <View style={styles.steps} accessible accessibilityLabel={`How it works: ${BOOKING_STEPS.join(', ')}`}>
            {BOOKING_STEPS.map((step, i) => (
              <View key={step} style={styles.step}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{i + 1}</Text>
                </View>
                <Text style={styles.stepLabel}>{step}</Text>
              </View>
            ))}
          </View>
          <Button title="Book a nanny" fullWidth onPress={openBooking} />
        </FadeInView>

        <FadeInView index={1} style={styles.group}>
          <Text style={styles.groupTitle}>With other mothers</Text>
          <View style={styles.list}>
            {COMMUNITY_SERVICES.map((service, i) => (
              <PressableScale
                key={service.filter}
                style={[styles.row, i < COMMUNITY_SERVICES.length - 1 && styles.rowDivider]}
                onPress={() =>
                  router.push({
                    pathname: '/(parent)/(tabs)/community',
                    params: { filter: service.filter },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${service.title}. ${service.description}`}
              >
                <IconCircle icon={service.icon} size="md" />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{service.title}</Text>
                  <Text style={styles.rowDescription}>{service.description}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </PressableScale>
            ))}
          </View>
        </FadeInView>

        <FadeInView index={2} style={styles.group}>
          <Text style={styles.groupTitle}>Rewards</Text>
          <View style={styles.list}>
            <PressableScale
              style={styles.row}
              onPress={openCarePoints}
              accessibilityRole="button"
              accessibilityLabel={`Care Points. ${pointsLabel ? `${pointsLabel}. ` : ''}Earn points with every completed booking`}
            >
              <IconCircle
                icon="ribbon-outline"
                size="md"
                backgroundColor={colors.tintYellow}
                iconColor={colors.tintAmber}
              />
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Care Points</Text>
                <Text style={styles.rowDescription}>Earn points with every completed booking</Text>
              </View>
              {pointsLabel ? (
                <View style={styles.pointsPill}>
                  <Text style={styles.pointsPillText}>{pointsLabel}</Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </PressableScale>
          </View>
        </FadeInView>
      </ScrollView>
    </ScreenContainer>
  );
}
