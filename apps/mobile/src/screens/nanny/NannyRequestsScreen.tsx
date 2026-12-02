import React, { useState } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Text } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@mobile/components/ui';
import { colors } from '@mobile/theme';
import {
  formatAllergySummary,
  formatChildrenSummary,
  hasAllergyWarning,
  type BookingResponse,
} from '@nanny-app/shared';
import { formatMoney } from '@mobile/lib/formatMoney';
import { formatBookingStatus } from '@mobile/lib/formatBookingStatus';
import {
  useAvailableBookings,
  useBookingList,
  useCheckOut,
  useAcceptBooking,
  fmtBookingDate,
  fmtBookingTime,
} from '@mobile/hooks/useBookings';
import { useClampedScroll } from '@mobile/hooks/useClampedScroll';
import { useRefreshScreenByUser } from '@mobile/hooks/useRefreshByUser';
import { useBookingShiftTimer } from '@mobile/hooks/useBookingShiftTimer';
import OngoingBookingBanner from '@mobile/components/OngoingBookingBanner';
import NannyExtensionRequestCard from '@mobile/components/NannyExtensionRequestCard';
import UpcomingShiftBanner, { confirmEndShift, confirmStartShift } from '@mobile/components/UpcomingShiftBanner';
import NannyBottomNav from '@mobile/components/NannyBottomNav';
import NannyTabHeader from '@mobile/components/NannyTabHeader';
import { styles } from './styles/nanny-requests-screen.styles';

type FilterKey = 'requests' | 'upcoming' | 'past' | 'declined';
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'requests', label: 'Requests' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'declined', label: 'Declined' },
];

// The Requests tab shows the OPEN broadcast pool (unassigned requests any nanny
// can claim), not the nanny's own bookings — so it uses a different endpoint.
// Upcoming includes bookings she has claimed that the parent hasn't paid for
// yet (APPROVED, plus legacy PENDING_CONFIRMATION) — otherwise a claimed
// request vanishes from every tab until the payment lands.
const STATUS_BY_FILTER: Record<Exclude<FilterKey, 'requests'>, string> = {
  upcoming: 'APPROVED,PENDING_CONFIRMATION,CONFIRMED,IN_PROGRESS',
  past: 'COMPLETED,MISSED',
  declined: 'CANCELLED',
};

const EMPTY_LABEL: Record<FilterKey, string> = {
  requests: 'No open requests right now',
  upcoming: 'No upcoming bookings',
  past: 'No past bookings',
  declined: 'No declined bookings',
};

export default function NannyRequestsScreen() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<FilterKey>('requests');
  const isRequestsTab = activeFilter === 'requests';

  const listOptions =
    activeFilter === 'upcoming'
      ? ({ sortBy: 'startTime' as const, sortDir: 'asc' as const })
      : undefined;

  // Both hooks are always mounted; only the relevant one is enabled/read.
  const available = useAvailableBookings(isRequestsTab);
  const owned = useBookingList(
    isRequestsTab ? undefined : STATUS_BY_FILTER[activeFilter],
    listOptions,
  );

  const requests = (isRequestsTab ? available.data : owned.data) ?? [];
  const isLoading = isRequestsTab ? available.isLoading : owned.isLoading;

  // A pull refreshes the banners above the chips (ongoing visit, extension
  // request) as well as the list under them.
  const { isRefreshingByUser, refreshByUser } = useRefreshScreenByUser();
  // Ending a shift empties Upcoming and drops the banner while she is
  // scrolled down to the booking she opened; keep the chips in reach.
  const clampedScroll = useClampedScroll();
  const checkOut = useCheckOut();
  const acceptBooking = useAcceptBooking();
  const { nearestBooking, canCheckIn, canCheckOut, blockedByBalanceDue } = useBookingShiftTimer(
    activeFilter === 'upcoming' ? requests : [],
  );

  const renderRequestCard = (booking: BookingResponse) => {
    const dateDisplay = fmtBookingDate(booking.date);
    const timeDisplay = fmtBookingTime(booking.startTime, booking.endTime);
    const motherName = `${booking.motherFirstName} ${booking.motherLastName}`;
    const isInProgress = booking.status === 'IN_PROGRESS';
    const showStart =
      activeFilter === 'upcoming' &&
      booking.status === 'CONFIRMED' &&
      nearestBooking?.id === booking.id &&
      canCheckIn;
    const showEnd =
      activeFilter === 'upcoming' &&
      isInProgress &&
      nearestBooking?.id === booking.id &&
      canCheckOut;
    // She is at the door inside the window, but the parent owes a balance after
    // an admin edit — the server will refuse check-in, so say why rather than
    // silently dropping the Start button.
    const showBalanceBlocked =
      activeFilter === 'upcoming' && nearestBooking?.id === booking.id && blockedByBalanceDue;
    const isClaiming = acceptBooking.isPending && acceptBooking.variables === booking.id;
    const isAwaitingPayment =
      booking.status === 'APPROVED' || booking.status === 'PENDING_CONFIRMATION';

    return (
      <View key={booking.id} style={styles.requestCard}>
        {/* Parent info */}
        <View style={styles.parentRow}>
          <View style={[styles.parentAvatar, { backgroundColor: colors.primaryMuted, justifyContent: 'center', alignItems: 'center' }]}>
            <Ionicons name="person" size={18} color={colors.primaryDark} />
          </View>
          <View style={styles.parentInfo}>
            <Text style={styles.parentName}>{motherName}</Text>
            <Text style={styles.requestedAt}>{new Date(booking.createdAt).toLocaleDateString()}</Text>
          </View>
          <View style={styles.amountBadge}>
            <Text style={styles.amountText}>{formatMoney(booking.nannyAmount)}</Text>
          </View>
        </View>

        {/* Details */}
        <View style={styles.detailsGrid}>
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textMuted} />
            <Text style={styles.detailText}>{dateDisplay}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={16} color={colors.textMuted} />
            <Text style={styles.detailText}>{timeDisplay} ({booking.durationHours}h)</Text>
          </View>
          {/* What she is actually accepting. Count and ages only — this card is
              in the open pool, before anyone has claimed the booking, so it must
              not identify the family. formatChildrenSummary omits names. */}
          {booking.children.length > 0 && (
            <View style={styles.detailRow}>
              <Ionicons name="people-outline" size={16} color={colors.textMuted} />
              <Text style={styles.detailText}>{formatChildrenSummary(booking.children)}</Text>
            </View>
          )}
          {/* Where, coarsely: the area is enough to judge the trip, and it is
              all the server sends before the booking is hers and paid for. */}
          {booking.address && (
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={16} color={colors.textMuted} />
              <Text style={styles.detailText}>{booking.address.area}</Text>
            </View>
          )}
        </View>

        {/* Allergies and conditions before she claims, so she can pass on a child she can't
            safely take. formatAllergySummary falls back to the age when a child
            has no name, so this carries the risk without the identity. */}
        {hasAllergyWarning(booking.children) && (
          <View style={styles.allergyBanner}>
            <Ionicons name="warning" size={16} color={colors.error} />
            <View style={styles.allergyBannerBody}>
              <Text style={styles.allergyBannerLabel}>ALLERGY / HEALTH</Text>
              <Text style={styles.allergyBannerText}>
                {formatAllergySummary(booking.children)}
              </Text>
            </View>
          </View>
        )}

        {/* Mother's review (past bookings) */}
        {activeFilter === 'past' && booking.myReview ? (
          <View style={styles.reviewBlock}>
            <Text style={styles.reviewLabel}>Rating & review</Text>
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
              <Text style={styles.reviewComment} numberOfLines={2}>
                {booking.myReview.comment}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Requests tab: claim the open request (first to accept wins) */}
        {isRequestsTab ? (
          <View style={styles.decisionSection}>
            <Pressable
              style={styles.acceptButton}
              onPress={() => acceptBooking.mutate(booking.id)}
              disabled={isClaiming}
            >
              <Text style={styles.acceptButtonText}>
                {isClaiming ? 'Accepting…' : 'Accept request'}
              </Text>
            </Pressable>
            <Text style={styles.decisionNote}>
              First to accept gets the booking. The parent pays once you accept.
            </Text>
          </View>
        ) : showBalanceBlocked ? (
          <View style={styles.blockedNote}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.goldWarm} />
            <Text style={styles.blockedNoteText}>
              Waiting on the parent — her booking was updated and she has a balance to pay
              before this shift can start.
            </Text>
          </View>
        ) : showStart || showEnd ? (
          <View style={styles.actionsRow}>
            {showStart ? (
              <Pressable
                style={styles.acceptButton}
                onPress={() => confirmStartShift(booking)}
              >
                <Text style={styles.acceptButtonText}>Start shift</Text>
              </Pressable>
            ) : null}
            {showEnd ? (
              <Pressable
                style={styles.declineButton}
                onPress={() => confirmEndShift(booking, checkOut)}
                disabled={checkOut.isPending}
              >
                <Text style={styles.declineButtonText}>End shift</Text>
              </Pressable>
            ) : null}
          </View>
        ) : isAwaitingPayment ? (
          <View style={[styles.statusBadge, styles.statusAwaitingPayment]}>
            <Text style={[styles.statusText, styles.statusAwaitingPaymentText]}>
              Awaiting parent payment
            </Text>
          </View>
        ) : (
          <View style={[styles.statusBadge,
            activeFilter === 'declined' ? styles.statusDeclined : styles.statusAccepted,
          ]}>
            <Text style={[styles.statusText,
              activeFilter === 'declined' ? styles.statusDeclinedText : styles.statusAcceptedText,
            ]}>
              {formatBookingStatus(booking.status)}
            </Text>
          </View>
        )}

        {/* Upcoming too, not only past: the details screen is where she reads
            each child's health notes, diet and interests before she goes. */}
        {activeFilter === 'past' || activeFilter === 'upcoming' ? (
          <Pressable
            style={styles.viewDetailsRow}
            onPress={() =>
              router.push({
                pathname: '/(nanny)/booking-detail',
                params: { bookingId: booking.id },
              } as never)
            }
          >
            <Text style={styles.viewDetailsText}>View details</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <ScreenContainer useSafeArea={false}>
      <ScrollView
        {...clampedScroll}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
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
        <OngoingBookingBanner />
        <NannyExtensionRequestCard />
        {activeFilter === 'upcoming' ? <UpcomingShiftBanner bookings={requests} /> : null}

        {/* Filter chips */}
        <View style={styles.filterRow}>
          {FILTERS.map((filter) => {
            const isActive = activeFilter === filter.key;
            return (
              <Pressable
                key={filter.key}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setActiveFilter(filter.key)}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Request cards */}
        {isLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.primaryDark} />
          </View>
        ) : requests.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={36} color={colors.taupe} />
            <Text style={styles.emptyStateText}>{EMPTY_LABEL[activeFilter]}</Text>
          </View>
        ) : (
          <View style={styles.requestsList}>
            {requests.map(renderRequestCard)}
          </View>
        )}
      </ScrollView>

      <NannyTabHeader title="Booking requests" />

      <NannyBottomNav activeTab="requests" />
    </ScreenContainer>
  );
}
