import React from 'react';
import { render } from '@testing-library/react-native';

// Capture what the parent Tabs navigator is configured with.
const mockTabsProps: { current: Record<string, unknown> | null } = { current: null };
jest.mock('expo-router', () => {
  const Tabs = (props: Record<string, unknown>) => {
    mockTabsProps.current = props;
    return null;
  };
  Tabs.Screen = () => null;
  return { Tabs };
});
jest.mock('@mobile/components/ParentTabBar', () => () => null);

import ParentTabsLayout from '../../app/(parent)/(tabs)/_layout';

describe('parent tabs', () => {
  // A natively driven scene fade can be left invisible: an interrupted fade's
  // late end callback writes its stale "hidden" value over the focused tab,
  // which then shows as a blank page until the next tab switch.
  it('switches tabs without a scene animation', () => {
    render(<ParentTabsLayout />);
    const screenOptions = mockTabsProps.current?.screenOptions as Record<string, unknown>;
    expect(screenOptions.animation).toBe('none');
    expect(screenOptions.sceneStyleInterpolator).toBeUndefined();
  });
});
