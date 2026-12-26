import React from 'react';
import { render } from '@testing-library/react-native';

import { BrandLoader, LoadingScreen } from '@mobile/components/ui';

describe('BrandLoader', () => {
  it('announces itself as loading', () => {
    const { getByRole } = render(<BrandLoader />);
    expect(getByRole('progressbar').props.accessibilityLabel).toBe('Loading');
  });

  it('shows and reads out its label', () => {
    const { getByText, getByRole } = render(<BrandLoader label="Confirming your payment…" />);
    getByText('Confirming your payment…');
    expect(getByRole('progressbar').props.accessibilityLabel).toBe('Confirming your payment…');
  });
});

describe('LoadingScreen', () => {
  it('fills the page with the loader', () => {
    const { getByRole } = render(<LoadingScreen />);
    getByRole('progressbar');
  });
});
