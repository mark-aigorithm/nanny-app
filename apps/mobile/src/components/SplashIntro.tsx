import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';

import { colors, motion } from '@mobile/theme';
import splashMark from '../../assets/splash-mark.png';
import splashWordmark from '../../assets/splash-wordmark.png';

/**
 * The size Expo draws the native splash image at (the top-level `splash`
 * config: 200dp, centred, on both platforms). The intro draws the same 1024
 * canvas at the same size and place, so the hand-off from the native splash
 * can't be seen: only then does anything move.
 */
const SPLASH_IMAGE_SIZE = 200;
/** Where the mark's centre sits on the canvas, so its beat doesn't drift. */
const MARK_ORIGIN = '50% 38%';

const { splash } = motion;

/**
 * The launch intro, laid over the app once fonts and auth are ready. It opens
 * exactly as the native splash ends (the mark on the blush page); the mark
 * gives one soft beat, "Mom's Hub" rises in under it, and the page fades into
 * the app, which has been rendering underneath all along. Under Reduce Motion
 * the whole logo shows and only fades. Touch-through and hidden from screen
 * readers, so it never holds anyone up; it unmounts when done.
 */
export default function SplashIntro() {
  const [done, setDone] = useState(false);
  const beat = useRef(new Animated.Value(1)).current;
  const word = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    let running: Animated.CompositeAnimation | null = null;

    const timing = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });

    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        const fadeOut = timing(exit, 1, splash.exit);
        if (reduced) word.setValue(1);
        running = reduced
          ? fadeOut
          : Animated.sequence([
              Animated.parallel([
                Animated.sequence([
                  timing(beat, splash.beatScale, splash.beatUp),
                  Animated.timing(beat, {
                    toValue: 1,
                    duration: splash.beatDown,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                  }),
                ]),
                Animated.sequence([
                  Animated.delay(splash.wordDelay),
                  timing(word, 1, splash.wordIn),
                ]),
              ]),
              Animated.delay(splash.hold),
              fadeOut,
            ]);
        running.start(({ finished }) => {
          if (finished) setDone(true);
        });
      });

    return () => {
      cancelled = true;
      running?.stop();
    };
  }, [beat, word, exit]);

  if (done) return null;

  const logoScale = exit.interpolate({ inputRange: [0, 1], outputRange: [1, splash.exitScale] });

  return (
    <Animated.View
      testID="splash-intro"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.page, { opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
    >
      <Animated.View style={[styles.logo, { transform: [{ scale: logoScale }] }]}>
        <Animated.Image
          source={splashMark}
          style={[styles.layer, { transformOrigin: MARK_ORIGIN, transform: [{ scale: beat }] }]}
        />
        <Animated.Image
          source={splashWordmark}
          style={[
            styles.layer,
            {
              opacity: word,
              transform: [
                { translateY: word.interpolate({ inputRange: [0, 1], outputRange: [splash.wordRise, 0] }) },
              ],
            },
          ]}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: SPLASH_IMAGE_SIZE,
    height: SPLASH_IMAGE_SIZE,
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    width: SPLASH_IMAGE_SIZE,
    height: SPLASH_IMAGE_SIZE,
  },
});
