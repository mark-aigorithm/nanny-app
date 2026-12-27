import { StyleSheet } from 'react-native';

import {
  colors,
  typeScale,
  spacing,
  screenPadding,
  borderRadius,
  shadows,
} from '@mobile/theme';

const STEP_NUMBER_SIZE = 24;

export const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.xs,
    gap: spacing['2xl'],
  },

  // Booking care: peach, like the booking card on Home, so the two read as
  // the same action.
  bookingCard: {
    backgroundColor: colors.warmLight,
    borderRadius: borderRadius['2xl'],
    padding: spacing.xl,
    gap: spacing.lg,
    ...shadows.sm,
  },
  bookingText: {
    gap: spacing.xs,
  },
  bookingTitle: {
    ...typeScale.headingLg,
    color: colors.textPrimary,
  },
  bookingBody: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
  },
  // Wraps under itself at large text instead of squeezing the labels.
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.lg,
    rowGap: spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepNumber: {
    width: STEP_NUMBER_SIZE,
    height: STEP_NUMBER_SIZE,
    borderRadius: borderRadius.full,
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    ...typeScale.captionBold,
    color: colors.primaryDark,
  },
  stepLabel: {
    ...typeScale.labelMd,
    color: colors.textPrimary,
  },

  // Grouped lists
  group: {
    gap: spacing.md,
  },
  groupTitle: {
    ...typeScale.headingMd,
    color: colors.textPrimary,
  },
  list: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    ...shadows.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    paddingVertical: spacing.md,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.warmBorder,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
  rowTitle: {
    ...typeScale.headingSm,
    color: colors.textPrimary,
  },
  rowDescription: {
    ...typeScale.bodySm,
    color: colors.textSecondary,
  },
  pointsPill: {
    flexShrink: 0,
    backgroundColor: colors.tintYellow,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  pointsPillText: {
    ...typeScale.captionBold,
    color: colors.tintAmber,
  },
});
