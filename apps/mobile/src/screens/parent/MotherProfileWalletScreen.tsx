import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text, wordSafeLabelProps } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import {
  Avatar,
  FadeInView,
  IconCircle,
  PressableScale,
  ScreenContainer,
  StackHeader,
} from '@mobile/components/ui';
import { useSignOut } from '@mobile/hooks/useAuth';
import { useConfirmDeleteAccount } from '@mobile/hooks/useConfirmDeleteAccount';
import { useGuestGate } from '@mobile/hooks/useGuestGate';
import { useUnreadMessageCount } from '@mobile/hooks/useMessaging';
import { usePackageHours } from '@mobile/hooks/usePackages';
import { useRefetchOnFocus } from '@mobile/hooks/useRefetchOnFocus';
import { useRewardWallet } from '@mobile/hooks/useRewards';
import { usePendingSurveys } from '@mobile/hooks/useSurveys';
import { useFloatingNavClearance } from '@mobile/hooks/useBottomInset';
import { currentPackageLabel, usablePackages } from '@mobile/lib/currentPackage';
import { useUserProfileStore } from '@mobile/store/userProfileStore';
import { colors, spacing } from '@mobile/theme';
import { styles } from './styles/mother-profile-wallet-screen.styles';

// Uber-style Account tab: name header, 2x2 quick tiles, promo cards, list.
// Screen-specific config stays local (see CLAUDE.md).
const QUICK_TILES: {
  key: 'account' | 'help' | 'inbox' | 'notifications';
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  { key: 'account', label: 'Account details', icon: 'person-circle-outline' },
  { key: 'help', label: 'Help', icon: 'help-buoy-outline' },
  { key: 'inbox', label: 'Inbox', icon: 'mail-outline' },
  { key: 'notifications', label: 'Notifications', icon: 'notifications-outline' },
];

export default function MotherProfileWalletScreen() {
  const navClearance = useFloatingNavClearance();
  const router = useRouter();
  const profile = useUserProfileStore((s) => s.profile);
  const signOut = useSignOut();
  const { confirmDeleteAccount, isDeleting } = useConfirmDeleteAccount();
  const { isGuest } = useGuestGate();
  const { data: unreadData } = useUnreadMessageCount(!isGuest);
  const hasUnread = (unreadData?.unreadCount ?? 0) > 0;
  const { data: packageHours, refetch: refetchPackageHours } = usePackageHours(!isGuest);
  const { data: rewardWallet, refetch: refetchRewardWallet } = useRewardWallet(!isGuest);
  // The Account tab stays mounted: re-read both balances whenever she comes
  // back to it, so hours and points spent or earned elsewhere show at once.
  useRefetchOnFocus([refetchPackageHours, refetchRewardWallet], !isGuest);
  const pendingSurveys = usePendingSurveys().data ?? [];
  const hoursValue = packageHours ? `${packageHours.availableHours}h` : '—';
  // Which package those hours come from — or that there isn't one.
  const hoursCaption = packageHours ? currentPackageLabel(packageHours) : 'available';
  // Packages are a way to pay for care, not a service, so they're offered here,
  // next to her hours, and only while she has none to draw from.
  const offerPackage = packageHours ? usablePackages(packageHours).length === 0 : false;
  const pointsValue = rewardWallet ? rewardWallet.pointsBalance.toLocaleString() : '—';

  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : '';
  const isVerified = profile?.approvalStatus === 'APPROVED';
  const memberYear = profile ? new Date(profile.createdAt).getFullYear() : null;

  const handleTilePress = (key: (typeof QUICK_TILES)[number]['key']) => {
    switch (key) {
      case 'account':
        router.push('/(parent)/account-details' as never);
        break;
      case 'help':
        router.push('/(parent)/customer-support' as never);
        break;
      case 'inbox':
        router.push('/(parent)/(tabs)/messages' as never);
        break;
      case 'notifications':
        router.push('/(parent)/(tabs)/notifications' as never);
        break;
    }
  };

  return (
    <ScreenContainer useSafeArea={false}>
      <StackHeader
        title={displayName || 'Account'}
        showBackButton={false}
        rightElement={
          <Avatar
            uri={profile?.avatarUrl ?? undefined}
            size="lg"
            fallbackInitial={profile?.firstName?.[0]}
          />
        }
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: navClearance + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statusPill}>
          {isVerified ? (
            <>
              <Ionicons name="shield-checkmark" size={12} color={colors.primaryDark} />
              <Text style={styles.statusPillText}>Verified</Text>
            </>
          ) : (
            <Text style={styles.statusPillText}>
              {memberYear ? `Member since ${memberYear}` : 'Member'}
            </Text>
          )}
        </View>

        {/* 2x2 quick tiles */}
        <FadeInView index={0} style={styles.tileGrid}>
          {QUICK_TILES.map((tile) => (
            <PressableScale
              key={tile.key}
              style={styles.tile}
              onPress={() => handleTilePress(tile.key)}
            >
              <View style={styles.tileIconWrap}>
                <Ionicons name={tile.icon} size={22} color={colors.textPrimary} />
                {tile.key === 'inbox' && hasUnread && <View style={styles.tileBadge} />}
              </View>
              <Text style={styles.tileLabel} {...wordSafeLabelProps(tile.label)}>
                {tile.label}
              </Text>
            </PressableScale>
          ))}
        </FadeInView>

        {/* Wallet: what she holds, plus a way to buy hours when she holds none. */}
        {!isGuest && (
          <FadeInView index={1} style={styles.walletCard}>
            <Text style={styles.walletTitle}>Wallet</Text>
            <View style={styles.walletRow}>
              <PressableScale
                style={styles.walletHalf}
                onPress={() => router.push('/(parent)/package-hours' as never)}
              >
                <IconCircle icon="time-outline" size="sm" />
                <Text style={styles.walletLabel}>Care hours</Text>
                <Text style={styles.walletValue}>{hoursValue}</Text>
                <Text style={styles.walletCaption}>{hoursCaption}</Text>
              </PressableScale>
              <View style={styles.walletDivider} />
              <PressableScale
                style={styles.walletHalf}
                onPress={() => router.push('/(parent)/rewards' as never)}
              >
                <IconCircle
                  icon="gift-outline"
                  size="sm"
                  backgroundColor={colors.tintYellow}
                  iconColor={colors.tintAmber}
                />
                <Text style={styles.walletLabel}>Care Points</Text>
                <Text style={styles.walletValue}>{pointsValue}</Text>
                <Text style={styles.walletCaption}>points</Text>
              </PressableScale>
            </View>
            {offerPackage && (
              <PressableScale
                style={styles.walletOffer}
                onPress={() => router.push('/(parent)/packages' as never)}
                accessibilityRole="button"
                accessibilityLabel="Buy a package. Prepay care hours and pay less per hour"
              >
                <View style={styles.walletOfferText}>
                  <Text style={styles.walletOfferTitle}>Buy a package</Text>
                  <Text style={styles.walletOfferBody}>Prepay care hours and pay less per hour</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.primaryDark} />
              </PressableScale>
            )}
          </FadeInView>
        )}

        {/* Time-bound, so it leads the promo cards; only shown with something to answer. */}
        {pendingSurveys.length > 0 && (
          <FadeInView index={2}>
            {/* "to answer" holds for a pending and a skipped survey alike. */}
            <PressableScale
              style={styles.promoCard}
              accessibilityRole="button"
              accessibilityLabel={`Surveys, ${pendingSurveys.length} to answer`}
              onPress={() => router.push('/(parent)/surveys' as never)}
            >
              <View style={styles.promoTextWrap}>
                <Text style={styles.promoTitle}>Surveys</Text>
                <Text style={styles.promoSubtitle}>{`${pendingSurveys.length} to answer`}</Text>
              </View>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <IconCircle icon="clipboard-outline" size="lg" />
              </View>
            </PressableScale>
          </FadeInView>
        )}

        {/* Promo cards. Children first: it's what every booking picks from. */}
        <FadeInView index={3}>
          <PressableScale
            style={styles.promoCard}
            onPress={() => router.push('/(parent)/children' as never)}
          >
            <View style={styles.promoTextWrap}>
              <Text style={styles.promoTitle}>Children</Text>
              <Text style={styles.promoSubtitle}>Who your nanny looks after</Text>
            </View>
            <IconCircle icon="happy-outline" size="lg" />
          </PressableScale>
        </FadeInView>

        <FadeInView index={4}>
          <PressableScale
            style={styles.promoCard}
            onPress={() =>
              router.push('/(parent)/addresses' as never)
            }
          >
            <View style={styles.promoTextWrap}>
              <Text style={styles.promoTitle}>Addresses</Text>
              <Text style={styles.promoSubtitle}>Where your nanny comes to</Text>
            </View>
            <IconCircle icon="location-outline" size="lg" />
          </PressableScale>
        </FadeInView>

        <FadeInView index={5}>
          <PressableScale
            style={styles.promoCard}
            onPress={() =>
              router.push('/(parent)/refer-a-friend' as never)
            }
          >
            <View style={styles.promoTextWrap}>
              <Text style={styles.promoTitle}>Refer a friend</Text>
              <Text style={styles.promoSubtitle}>You each get a discount</Text>
            </View>
            <IconCircle icon="people-outline" size="lg" />
          </PressableScale>
        </FadeInView>

        {/* List section */}
        <FadeInView index={6} style={styles.listSection}>
          <PressableScale
            style={styles.listItem}
            disabled={signOut.isPending || isDeleting}
            onPress={() =>
              signOut.mutate(undefined, {
                onSuccess: () => router.replace('/'),
              })
            }
          >
            <Ionicons name="log-out-outline" size={22} color={colors.errorDark} />
            <Text style={[styles.listItemLabel, styles.listItemDestructive]}>
              {signOut.isPending ? 'Signing out…' : 'Sign out'}
            </Text>
          </PressableScale>
          <PressableScale
            style={styles.listItem}
            disabled={isDeleting || signOut.isPending}
            onPress={confirmDeleteAccount}
          >
            <Ionicons name="trash-outline" size={22} color={colors.errorDark} />
            <Text style={[styles.listItemLabel, styles.listItemDestructive]}>
              {isDeleting ? 'Deleting…' : 'Delete account'}
            </Text>
          </PressableScale>
        </FadeInView>
      </ScrollView>
    </ScreenContainer>
  );
}
