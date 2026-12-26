import { StyleSheet } from 'react-native';

import {
  colors,
  typeScale,
  spacing,
  screenPadding,
  borderRadius,
  shadows,
} from '@mobile/theme';

export const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.xs,
    gap: spacing.lg,
  },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusPillText: {
    ...typeScale.labelSm,
    color: colors.textPrimary,
  },

  // 2x2 quick tiles
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    minHeight: 56,
  },
  tileLabel: {
    ...typeScale.labelMd,
    color: colors.textPrimary,
    // A row child won't shrink below its text width by default, so on narrow
    // screens or large system font sizes the label spills out of the tile.
    // Shrinking lets it wrap onto a second line inside the tile instead.
    flexShrink: 1,
  },
  tileIconWrap: {
    position: 'relative',
  },
  tileBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.error,
  },

  // Wallet: two balances side by side, each opening its own history
  walletCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.sm,
  },
  walletTitle: {
    ...typeScale.headingSm,
    color: colors.textPrimary,
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  walletHalf: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xxs,
  },
  walletDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.warmBorder,
    marginHorizontal: spacing.lg,
  },
  walletLabel: {
    ...typeScale.labelMd,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  walletValue: {
    ...typeScale.headingMd,
    color: colors.textPrimary,
  },
  walletCaption: {
    ...typeScale.bodySm,
    color: colors.textMuted,
  },
  // Only while she has no usable package: a quiet row under the balances.
  walletOffer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.warmBorder,
  },
  walletOfferText: {
    flex: 1,
    gap: spacing.xxs,
  },
  walletOfferTitle: {
    ...typeScale.labelMd,
    color: colors.primaryDark,
  },
  walletOfferBody: {
    ...typeScale.bodySm,
    color: colors.textSecondary,
  },

  // Promo cards (title + subtitle left, icon circle right)
  promoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    ...shadows.sm,
  },
  promoTextWrap: {
    flex: 1,
  },
  promoTitle: {
    ...typeScale.headingSm,
    color: colors.textPrimary,
  },
  promoSubtitle: {
    ...typeScale.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.xxs,
  },

  // List section
  listSection: {
    marginTop: spacing.sm,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
  },
  listItemLabel: {
    ...typeScale.labelLg,
    color: colors.textPrimary,
    flex: 1,
  },
  listItemDestructive: {
    color: colors.errorDark,
  },
});
