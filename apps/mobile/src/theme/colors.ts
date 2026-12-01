/**
 * Mom's Hub palette (visual identity, 2026-12). Four brand colours: pink
 * #f94573, plum #65123d, yellow #ffb410 and blush #f7e8eb. Everything else
 * here is a tint or shade of those, measured from the designer's mock-ups.
 *
 * Token names predate the rebrand (sage/taupe era) and are kept so call sites
 * don't churn; the comments say what each one is now.
 */
const palette = {
  // Primary palette
  /** Brand pink. Decoration only (background blobs, gradients) and the big
   *  CTA fill (`brandAction`); 3.4:1 with white, too light for small text. */
  primary: '#f94573',
  /** Deep pink, the app's accent: text, links, icons, spinners, selected
   *  borders, progress. 5.2:1 on white, 4.7:1 on the blush page. */
  primaryDark: '#cf2657',
  primaryMuted: 'rgba(249,69,115,0.12)',

  // Backgrounds
  /** Blush page background. */
  background: '#fdf2f6',
  surface: '#ffffff',
  /** Light pink fill: image placeholders, unselected chips, icon circles. */
  surfaceMuted: '#fce4ea',

  // Warm neutrals — now the pink and peach fills of the mock-ups
  /** Pink tile (Account and Services tiles, chips, header fill). */
  taupe: '#f8d5db',
  taupeLight: 'rgba(248,213,219,0.5)',
  taupeHeader: '#f8d5db',
  warmBorder: '#f3cdd7',
  /** Peach: inputs, steppers, the "Book a Nanny" card, avatar fill. */
  warmLight: '#fde0c9',
  warmSubtle: '#fdeee4',

  // Text — plum family
  textPrimary: '#65123d',
  textSecondary: '#6e3a55',
  textMuted: '#8a5c72',
  textTertiary: '#7d4a63',
  textDark: '#4d0d2e',
  textPlaceholder: '#b38a9c',

  // Activity type tints
  tintPurple: '#f1d6ef',
  tintYellow: '#ffe9b3',
  /** Dark amber for text and icons on yellow tints (6:1 on `tintYellow`). */
  tintAmber: '#7a4f00',

  // Amber accent (was bronze)
  bronze: '#c98a1a',

  // Neutral fills (skeletons, dividers, disabled)
  neutralLight: '#eee0e5',
  errorLight: '#fdf0ee',

  // Accent / semantic
  /** Brand yellow: ratings, Care Points, progress fills. */
  gold: '#ffb410',
  goldWarm: '#f0a300',
  error: '#c0634a',
  errorDark: '#ba1a1a',
  favorited: '#f94573',
  // "Success" in brand colours — there is no green in the identity. Like the
  // mock-ups' yellow "Verified" pill: confirmed badges, savings and done
  // ticks are a yellow tint with plum text and icons (11:1). `success` itself
  // (ticks, met requirements, a confirming fill) is the deep pink accent.
  success: '#cf2657',
  successDark: '#65123d',
  successLight: '#ffe9b3',
  successText: '#65123d',
  /** Was the live green; now the brand yellow (online dots). */
  liveGreen: '#ffb410',

  // Utility
  white: '#ffffff',
  black: '#000000',
  transparent: 'transparent',
  overlay: 'rgba(60,8,35,0.45)',
  overlayLight: 'rgba(60,8,35,0.15)',
  borderSubtle: 'rgba(101,18,61,0.08)',
} as const;

export const colors = {
  ...palette,
  // Filled-button roles. Aliases of palette values, not new hues.
  // Small filled things with white content (selected chip or pill, badge,
  // sent bubble, small button) use the deep pink `primaryAction`, 5.2:1 with
  // white. Only the big CTA (a `md` primary Button, label 19 bold = WCAG
  // large text) takes the exact brand pink `brandAction`, where 3:1 is the
  // bar and white on it is 3.4:1. `primary` stays decoration elsewhere; a
  // layout guard enforces it. Disabled is the neutral fill the palette keeps
  // for it, with a muted label, so it never reads as enabled.
  primaryAction: palette.primaryDark,
  brandAction: palette.primary,
  // "Live" surfaces: the on-shift cards and banner, for mother and nanny.
  // Plum, so a running shift stands out without a hue from outside the brand
  // (they were dark green). Yellow marks what is live: the label, the dot,
  // the progress fill (6.9:1 on plum); secondary text is the pink tile (9:1).
  liveSurface: palette.textPrimary,
  onLiveSurface: palette.white,
  onLiveSurfaceMuted: palette.taupe,
  liveAccent: palette.gold,
  onPrimaryAction: palette.white,
  actionDisabled: palette.neutralLight,
  onActionDisabled: palette.textMuted,
} as const;

export type ColorToken = keyof typeof colors;
