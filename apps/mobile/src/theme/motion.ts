/**
 * Motion tokens — the app moves the way it looks: soft, calm, unhurried.
 * Short fades and small rises, springs with no visible bounce. Every animated
 * surface reads its timing from here and turns itself off under the OS
 * Reduce Motion setting (see `useReducedMotion`).
 */
export const motion = {
  duration: {
    fast: 150,
    base: 220,
    slow: 320,
  },
  /** Scale a pressable settles to while held. */
  pressScale: 0.97,
  spring: {
    /** Press in/out — stiff and critically damped, so it never wobbles. */
    press: { stiffness: 420, damping: 32, mass: 1 },
    /** Tab-bar indicator glide — slightly softer so the travel is visible. */
    indicator: { stiffness: 260, damping: 28, mass: 1 },
  },
  /** Delay between successive list items entering. */
  stagger: 40,
  /** Items at or past this index enter together, so long lists don't trickle. */
  staggerCap: 6,
  /** Distance (px) an entering element rises into place. */
  entranceOffset: 8,
  /**
   * The launch intro (SplashIntro): the mark gives one soft beat, the wordmark
   * rises in under it, a short hold, then the page fades into the app.
   * About 1.3 s in all; under Reduce Motion only the exit fade runs.
   */
  /**
   * BrandLoader: one cycle is a heartbeat (a strong beat, a softer second
   * one, then rest) with a halo rippling out of the heart and the dots
   * filling in turn. Under Reduce Motion the mark only breathes in opacity.
   */
  loader: {
    cycle: 1400,
    beatScale: 1.12,
    secondBeatScale: 1.07,
    haloScale: 1.9,
    breathe: 1200,
  },
  splash: {
    beatScale: 1.08,
    beatUp: 220,
    beatDown: 320,
    wordDelay: 160,
    wordIn: 420,
    wordRise: 16,
    hold: 380,
    exit: 320,
    exitScale: 1.04,
  },
} as const;
