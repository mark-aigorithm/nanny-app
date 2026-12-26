import { StyleSheet } from 'react-native';
import {
  colors,
  fontFamily,
  typeScale,
  spacing,
  borderRadius,
  shadows,
  screenPadding,
  PARENT_TAB_CONTENT_TOP,
} from '@mobile/theme';

export const styles = StyleSheet.create({
  // Scroll
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: PARENT_TAB_CONTENT_TOP,
    paddingHorizontal: screenPadding,
    gap: spacing['2xl'],
  },

  // Guest browsing
  guestWelcomeCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.sm,
  },
  guestWelcomeTitle: {
    ...typeScale.headingMd,
    color: colors.textPrimary,
  },
  guestWelcomeBody: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  greeting: {
    ...typeScale.displaySm,
    color: colors.textPrimary,
  },

  // Primary action: photo card. The copy keeps the left half; the photo fills
  // the right and fades into the card colour so the two read as one surface.
  heroCard: {
    minHeight: 180,
    justifyContent: 'center',
    backgroundColor: colors.warmLight,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    ...shadows.sm,
  },
  heroPhotoWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '50%',
  },
  heroPhoto: {
    width: '100%',
    height: '100%',
  },
  heroPhotoFade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '40%',
  },
  heroCopy: {
    width: '55%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.xxs,
  },
  heroCardTitle: {
    ...typeScale.headingLg,
    color: colors.textPrimary,
  },
  heroCardSubtitle: {
    ...typeScale.bodyLg,
    color: colors.textSecondary,
  },
  heroButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },

  // More services
  servicesSection: {
    gap: spacing.md,
  },
  servicesCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    ...shadows.sm,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 64,
    paddingVertical: spacing.md,
  },
  serviceRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.warmBorder,
  },
  serviceText: {
    flex: 1,
    gap: spacing.xxs,
  },
  serviceTitle: {
    ...typeScale.headingSm,
    color: colors.textPrimary,
  },
  serviceDescription: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
  },

  // Hero
  heroSection: {
    gap: spacing['2xl'],
  },
  heroTitle: {
    ...typeScale.displayMd,
    lineHeight: 35,
    color: colors.textPrimary,
  },
  heroImageWrap: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    height: 192,
    ...shadows.sm,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlayLight,
  },

  // Filters
  filtersScroll: {
    marginHorizontal: -screenPadding,
  },
  filtersContent: {
    paddingHorizontal: screenPadding,
    gap: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: borderRadius.full,
  },
  chipActive: {
    backgroundColor: colors.primaryDark,
    ...shadows.sm,
  },
  chipInactive: {
    backgroundColor: 'rgba(235,221,210,0.5)',
  },
  chipText: {
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  chipTextActive: {
    color: colors.white,
  },
  chipTextInactive: {
    color: colors.textTertiary,
  },

  // Section
  section: {
    gap: spacing['2xl'],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typeScale.headingLg,
    lineHeight: 28,
    color: colors.textPrimary,
  },
  viewAll: {
    ...typeScale.labelMd,
    color: colors.primaryDark,
  },

  // Nanny card
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    ...shadows.sm,
    elevation: 2,
  },
  cardPhotoWrap: {
    height: 280,
    backgroundColor: colors.surfaceMuted,
  },
  cardPhoto: {
    width: '100%',
    height: '100%',
  },
  verifiedBadge: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  verifiedText: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    color: colors.white,
    letterSpacing: 0.5,
  },
  cardBody: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  cardNameCol: {
    flex: 1,
    gap: spacing.xxs,
    marginRight: spacing.md,
  },
  cardName: {
    ...typeScale.headingMd,
    lineHeight: 28,
    letterSpacing: 0,
    color: colors.textPrimary,
  },
  cardMeta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ratingText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textDark,
  },
  cardBio: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.surfaceMuted,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xxs,
  },
  priceAmount: {
    fontFamily: fontFamily.bold,
    fontSize: 18,
    lineHeight: 28,
    color: colors.primaryDark,
  },
  priceUnit: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  bookBtn: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: screenPadding,
    paddingVertical: 10,
    borderRadius: borderRadius.full,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  bookBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: colors.white,
  },

  // Editorial
  editorial: {
    backgroundColor: 'rgba(235,221,210,0.3)',
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: 'rgba(196,200,191,0.1)',
    paddingHorizontal: 25,
    paddingTop: 28,
    paddingBottom: screenPadding,
    gap: spacing.sm,
  },
  editorialTag: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.2,
    color: colors.goldWarm,
    textTransform: 'uppercase',
  },
  editorialTitle: {
    ...typeScale.headingLg,
    lineHeight: 28,
    color: colors.textPrimary,
  },
  editorialBody: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  readBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: colors.primaryDark,
  },
});
