import React, { useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { Text } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import OngoingBookingBanner from '@mobile/components/OngoingBookingBanner';
import { FadeInView, PressableScale } from '@mobile/components/ui';
import { colors, screenPadding } from '@mobile/theme';
import type { BookingTabKey } from '@mobile/types';
import type { BookingResponse } from '@nanny-app/shared';
import { useBookingList, fmtBookingDate, fmtBookingTime } from '@mobile/hooks/useBookings';
import { useRefreshScreenByUser } from '@mobile/hooks/useRefreshByUser';
import { useFloatingNavClearance } from '@mobile/hooks/useBottomInset';
import { payBookingParams } from '@mobile/lib/bookingDraft';
import { formatMoney } from '@mobile/lib/formatMoney';
import { isNothingToPay } from '@mobile/lib/nothingToPay';
import { formatBookingStatus } from '@mobile/lib/formatBookingStatus';
import { styles } from './styles/booking-history-screen.styles';

const TABS: { key: BookingTabKey; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];

const STATUS_BY_TAB: Record<BookingTabKey, string> = {
  upcoming: 'PENDING,APPROVED,PENDING_CONFIRMATION,CONFIRMED,IN_PROGRESS',
  past: 'COMPLETED,MISSED',
  cancelled: 'CANCELLED,REFUNDED',
};

export default function BookingHistoryScreen() {
  const navClearance = useFloatingNavClearance();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<BookingTabKey>('upcoming');

  const { data: bookings = [], isLoading } = useBookingList(
    STATUS_BY_TAB[activeTab],
    activeTab === 'upcoming' ? { sortBy: 'startTime', sortDir: 'asc' } : undefined,
  );
  // A pull refreshes the ongoing-visit banner as well as the list under the tabs.
  const { isRefreshingByUser, refreshByUser } = useRefreshScreenByUser();

  const handleViewDetails = (bookingId: string) => {
    router.push({
      pathname: '/(parent)/book/booking-detail',
      params: { bookingId },
    } as never);
  };

  const handleLeaveReview = (bookingId: string) => {
    router.push({
      pathname: '/(parent)/book/review',
      params: { bookingId },
    } as never);
  };

  const handleCompletePayment = (booking: BookingResponse) => {
    router.push({
      pathname: '/(parent)/book/booking-step-3',
      params: payBookingParams(booking) as never,
    } as never);
  };

  // The list starts below the status bar rather than under it: iOS draws the
  // pull-to-refresh spinner at the list's top edge, so under the notch it was
  // never seen.
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" translucent backgroundColor={colors.transparent} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: navClearance + screenPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshingByUser}
            onRefresh={refreshByUser}
            tintColor={colors.primaryDark}
            colors={[colors.primaryDark]}
          />
        }
      >
        <Text style={styles.screenTitle}>Activity</Text>

        <OngoingBookingBanner
          onPressBooking={(booking) =>
            router.push({
              pathname: '/(parent)/book/booking-detail',
              params: { bookingId: booking.id },
            } as never)
          }
        />

        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <PressableScale
                key={tab.key}
                style={[styles.tab, isActive && styles.tabActive]}
                haptic="select"
                onPress={() => setActiveTab(tab.key)}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {isLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.primaryDark} />
          </View>
        ) : bookings.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyStateText}>No {activeTab} bookings</Text>
          </View>
        ) : activeTab === 'upcoming' ? (
          <View style={styles.section}>
            {bookings.map((booking, index) => (
              <FadeInView key={booking.id} index={index}>
                <BookingCard
                  booking={booking}
                  onViewDetails={handleViewDetails}
                  onCompletePayment={handleCompletePayment}
                />
              </FadeInView>
            ))}
          </View>
        ) : activeTab === 'past' ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Past bookings</Text>
            {bookings.map((booking, index) => (
              <FadeInView key={booking.id} index={index}>
                <BookingCard
                  booking={booking}
                  onViewDetails={handleViewDetails}
                  onLeaveReview={handleLeaveReview}
                />
              </FadeInView>
            ))}
          </View>
        ) : (
          <View style={styles.section}>
            {bookings.map((booking, index) => (
              <FadeInView key={booking.id} index={index}>
                <BookingCard
                  booking={booking}
                  onViewDetails={handleViewDetails}
                  variant="cancelled"
                />
              </FadeInView>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function BookingCard({
  booking,
  onViewDetails,
  onLeaveReview,
  onCompletePayment,
  variant = 'default',
}: {
  booking: BookingResponse;
  onViewDetails: (id: string) => void;
  onLeaveReview?: (id: string) => void;
  onCompletePayment?: (booking: BookingResponse) => void;
  variant?: 'default' | 'cancelled';
}) {
  const nannyName = booking.nanny
    ? `${booking.nanny.firstName} ${booking.nanny.lastName}`
    : null;
  const nannyPhoto = booking.nanny?.avatarUrl;
  const dateDisplay = fmtBookingDate(booking.date);
  const timeDisplay = fmtBookingTime(booking.startTime, booking.endTime);
  const isCompleted = booking.status === 'COMPLETED';
  const cardStyle = variant === 'cancelled' ? styles.pastCard : styles.card;
  const statusStyle = variant === 'cancelled' || isCompleted ? styles.completedBadge : styles.statusBadge;
  const statusTextStyle = variant === 'cancelled' || isCompleted ? styles.completedBadgeText : styles.statusBadgeText;

  // Secondary actions still live inside the card. They are nested touchables,
  // so a tap on one is handled there and never falls through to the card.
  const hasFooterAction = Boolean(onLeaveReview && isCompleted && !booking.myReview);

  return (
    <PressableScale
      style={cardStyle}
      onPress={() => onViewDetails(String(booking.id))}
      accessibilityRole="button"
      accessibilityLabel={`${nannyName ?? 'Booking'} on ${dateDisplay}, ${formatBookingStatus(
        booking.status,
      )}. View details.`}
    >
      <View style={styles.nannyRow}>
        {variant !== 'cancelled' && nannyName ? (
          <View style={styles.nannyPhotoWrapper}>
            {nannyPhoto ? (
              <Image source={{ uri: nannyPhoto }} style={styles.nannyPhoto} resizeMode="cover" />
            ) : (
              <View style={[styles.nannyPhoto, { backgroundColor: colors.primaryMuted, justifyContent: 'center', alignItems: 'center' }]}>
                <Ionicons name="person" size={20} color={colors.primaryDark} />
              </View>
            )}
          </View>
        ) : null}
        <View style={styles.nannyInfo}>
          {/* Unclaimed requests have no one to name, so the date leads instead
              of a placeholder identity — the status badge carries the rest. */}
          <Text style={styles.nannyName}>{nannyName ?? dateDisplay}</Text>
          <Text style={styles.bookedTimesText}>
            {nannyName
              ? variant === 'cancelled'
                ? dateDisplay
                : `${dateDisplay} · ${timeDisplay}`
              : timeDisplay}
          </Text>
          {isCompleted && !variant ? (
            <Text style={styles.bookedTimesText}>{formatMoney(booking.totalAmount)} total</Text>
          ) : null}
        </View>

        {/* The card itself is the tap target now, so it needs to look like one. */}
        <View style={styles.cardChevron}>
          <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
        </View>
      </View>

      <View style={statusStyle}>
        <Text style={statusTextStyle}>{formatBookingStatus(booking.status)}</Text>
      </View>

      {variant !== 'cancelled' && !isCompleted ? (
        <>
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textMuted} />
            <Text style={styles.detailText}>{dateDisplay}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={16} color={colors.textMuted} />
            <Text style={styles.detailText}>{timeDisplay}</Text>
          </View>
        </>
      ) : null}

      {booking.cancellationReason ? (
        <Text style={[styles.bookedTimesText, { marginTop: 4 }]}>
          Reason: {booking.cancellationReason}
        </Text>
      ) : null}

      {isCompleted && booking.myReview ? (
        <View style={styles.yourReviewBlock}>
          <Text style={styles.yourReviewLabel}>Your review</Text>
          <View style={styles.reviewStarsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Ionicons
                key={star}
                name={star <= booking.myReview!.rating ? 'star' : 'star-outline'}
                size={14}
                color={colors.gold}
              />
            ))}
          </View>
          {booking.myReview.comment ? (
            <Text style={styles.yourReviewComment} numberOfLines={2}>
              {booking.myReview.comment}
            </Text>
          ) : null}
        </View>
      ) : null}

      {booking.status === 'APPROVED' && onCompletePayment ? (
        <PressableScale
          style={styles.payButton}
          haptic="tap"
          onPress={() => onCompletePayment(booking)}
        >
          <Ionicons
            name={isNothingToPay(booking) ? 'checkmark-circle-outline' : 'card-outline'}
            size={16}
            color={colors.white}
          />
          <Text style={styles.payButtonText}>
            {isNothingToPay(booking) ? 'Confirm booking' : 'Complete payment'}
          </Text>
        </PressableScale>
      ) : null}

      {/* Only drawn when something still sits below it — a divider with an
          empty row under it was what the old "View details" link left behind. */}
      {hasFooterAction ? (
        <>
          <View style={styles.cardDivider} />
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.leaveReviewRow}
              activeOpacity={0.7}
              onPress={() => onLeaveReview!(String(booking.id))}
            >
              <Ionicons name="star" size={14} color={colors.gold} />
              <Text style={styles.leaveReviewText}>Leave review</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </PressableScale>
  );
}
