import { AccessibilityInfo } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';

import SplashIntro from '@mobile/components/SplashIntro';

describe('SplashIntro', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function settle() {
    // Let the Reduce Motion read resolve, then run the animation to its end.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(5000);
    });
  }

  it('covers the app without blocking touches or screen readers, then goes away', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    render(<SplashIntro />);

    const intro = screen.getByTestId('splash-intro', { includeHiddenElements: true });
    expect(intro.props.pointerEvents).toBe('none');
    expect(intro.props.importantForAccessibility).toBe('no-hide-descendants');

    await settle();
    expect(screen.queryByTestId('splash-intro', { includeHiddenElements: true })).toBeNull();
  });

  it('only fades under Reduce Motion, and still goes away', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    render(<SplashIntro />);

    await settle();
    expect(screen.queryByTestId('splash-intro', { includeHiddenElements: true })).toBeNull();
  });
});
