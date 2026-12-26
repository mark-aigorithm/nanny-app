import React from 'react';
import { StyleSheet, View } from 'react-native';

import { screenPadding } from '@mobile/theme';
import BrandLoader from './brand-loader';
import ScreenContainer from './screen-container';

interface LoadingScreenProps {
  /** One short line under the mark, e.g. "Confirming your payment…". */
  label?: string;
}

/**
 * A whole page that is still loading: the beating heart centred on the blush
 * background. For a page that has a header or other chrome already, put a
 * `BrandLoader size="lg"` in its content instead.
 */
export default function LoadingScreen({ label }: LoadingScreenProps) {
  return (
    <ScreenContainer useSafeArea={false}>
      <View style={styles.center}>
        <BrandLoader size="lg" label={label} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: screenPadding,
  },
});
