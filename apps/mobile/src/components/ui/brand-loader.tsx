import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { useReducedMotion } from '@mobile/hooks/useReducedMotion';
import { borderRadius, colors, motion, spacing, typeScale } from '@mobile/theme';
import { Text } from './text';
// The splash mark cropped to the heart itself (splash-mark.png carries the
// native splash's padding).
import mark from '../../../assets/loader-mark.png';

type BrandLoaderSize = 'sm' | 'md' | 'lg';

// Heights; the cropped mark is a little taller than wide (211×232).
const MARK_HEIGHT: Record<BrandLoaderSize, number> = {
  sm: 20,
  md: 36,
  lg: 64,
};
const MARK_ASPECT = 211 / 232;
const DOT_SIZE = 6;
const DOT_COUNT = 3;

interface BrandLoaderProps {
  /** `sm` sits inline beside text, `md` fills a content area, `lg` a whole page. */
  size?: BrandLoaderSize;
  /** Shown under the mark (and read out instead of "Loading"). */
  label?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's loading indicator: the Mom's Hub heart beating — a strong beat, a
 * softer second one, then rest — with a blush halo rippling out of it and
 * (from `md` up) three dots filling in turn. Use it wherever content is
 * loading; keep `ActivityIndicator` only inside buttons and coloured pills,
 * where a spinner in the label colour reads better.
 *
 * Everything hangs off one 0→1 driver on the native thread, so the beat, halo
 * and dots stay in step. Under Reduce Motion the mark breathes in opacity
 * instead (no scaling), so it still visibly reads as working.
 */
export default function BrandLoader({
  size = 'md',
  label,
  accessibilityLabel,
  style,
}: BrandLoaderProps) {
  const reducedMotion = useReducedMotion();
  const cycle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    cycle.setValue(0);
    const loop = reducedMotion
      ? Animated.loop(
          Animated.sequence([
            Animated.timing(cycle, {
              toValue: 1,
              duration: motion.loader.breathe,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(cycle, {
              toValue: 0,
              duration: motion.loader.breathe,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ]),
        )
      : Animated.loop(
          // Snap back to 0 explicitly: a loop of a lone timing is left at its
          // end value when the loop's reset doesn't restore it, and the
          // heartbeat would play once and stop.
          Animated.sequence([
            Animated.timing(cycle, {
              toValue: 1,
              duration: motion.loader.cycle,
              easing: Easing.linear,
              useNativeDriver: true,
            }),
            Animated.timing(cycle, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        );
    loop.start();
    return () => loop.stop();
  }, [cycle, reducedMotion]);

  const height = MARK_HEIGHT[size];
  const width = height * MARK_ASPECT;
  const haloSize = height * 1.15;
  const showDots = size !== 'sm';

  // Lub-dub: up fast, settle, a smaller second beat, then rest for the cycle.
  const markStyle = reducedMotion
    ? { opacity: cycle.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }
    : {
        transform: [
          {
            scale: cycle.interpolate({
              inputRange: [0, 0.1, 0.2, 0.3, 0.45, 1],
              outputRange: [
                1,
                motion.loader.beatScale,
                1,
                motion.loader.secondBeatScale,
                1,
                1,
              ],
            }),
          },
        ],
      };

  // The halo leaves the heart on the first beat and fades as it grows.
  const haloStyle = {
    opacity: cycle.interpolate({
      inputRange: [0, 0.08, 0.7, 1],
      outputRange: [0, 0.9, 0, 0],
    }),
    transform: [
      {
        scale: cycle.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [0.8, motion.loader.haloScale, motion.loader.haloScale],
        }),
      },
    ],
  };

  // Each dot lights up a little after the one before it, during the rest.
  const dotStyle = (index: number) => {
    const start = 0.35 + index * 0.15;
    return {
      opacity: cycle.interpolate({
        inputRange: [0, start, start + 0.15, start + 0.3, 1],
        outputRange: [0.25, 0.25, 1, 0.25, 0.25],
      }),
    };
  };

  return (
    <View
      style={[styles.container, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? label ?? 'Loading'}
    >
      <View style={[styles.markArea, { width: haloSize, height: haloSize }]}>
        {reducedMotion ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.halo,
              { width: haloSize, height: haloSize, borderRadius: haloSize / 2 },
              haloStyle,
            ]}
          />
        )}
        <Animated.Image source={mark} style={[{ width, height }, markStyle]} resizeMode="contain" />
      </View>

      {showDots ? (
        <View style={styles.dots}>
          {Array.from({ length: DOT_COUNT }, (_, i) => (
            <Animated.View
              key={i}
              style={[styles.dot, reducedMotion ? styles.dotStill : dotStyle(i)]}
            />
          ))}
        </View>
      ) : null}

      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  markArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    backgroundColor: colors.primaryMuted,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryDark,
  },
  dotStill: {
    opacity: 0.5,
  },
  label: {
    ...typeScale.bodyMd,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
