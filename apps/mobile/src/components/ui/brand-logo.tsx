import React from 'react';
import { Image } from 'react-native';
import type { ImageStyle, StyleProp } from 'react-native';

import { APP_NAME } from '@mobile/constants';
import logo from '../../../assets/logo-horizontal.png';

/** The artwork's aspect ratio (assets/logo-horizontal.png is 260×120). */
const LOGO_ASPECT = 260 / 120;

type BrandLogoProps = {
  /** Rendered height in dp; the width follows the artwork. Default 40. */
  height?: number;
  style?: StyleProp<ImageStyle>;
};

/**
 * The horizontal Mom's Hub logo (mark + wordmark). Use it wherever a screen
 * carries the brand — never the app name as plain text.
 */
export default function BrandLogo({ height = 40, style }: BrandLogoProps) {
  return (
    <Image
      source={logo}
      style={[{ height, width: Math.round(height * LOGO_ASPECT) }, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={APP_NAME}
    />
  );
}
