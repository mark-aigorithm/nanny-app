import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('@mobile/lib/api', () => ({
  api: { get: jest.fn().mockResolvedValue({ data: { data: { unreadCount: 0 }, error: null } }) },
  unwrap: jest.fn((promise: Promise<{ data: { data: unknown; error: string | null } }>) =>
    promise.then((res) => res.data.data),
  ),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

// The booking gate passes through by default (a mother with an approved ID).
jest.mock('@mobile/hooks/useIdGate', () => ({
  useIdGate: () => ({ needsId: false, gate: (fn: () => void) => fn }),
}));

// Her Care Points balance, shown on the Care Points row.
jest.mock('@mobile/hooks/useRewards', () => ({
  useRewardWallet: (enabled: boolean) => ({ data: enabled ? { pointsBalance: 1240 } : undefined }),
}));

// No SafeAreaProvider in jest — stub the insets hook the floating bar uses.
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import ServicesHubScreen from '@mobile/screens/parent/ServicesHubScreen';
import { usePendingPromoStore } from '@mobile/store/pendingPromoStore';
import { useGuestStore } from '@mobile/store/guestStore';
import { useRegisterPromptStore } from '@mobile/store/registerPromptStore';

function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ServicesHubScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useGuestStore.setState({ isGuest: false });
  useRegisterPromptStore.setState({ message: null });
});

describe('ServicesHubScreen', () => {
  it('never carries a stale promo code into a booking it starts', () => {
    usePendingPromoStore.setState({ pendingPromoCode: 'STALE' });
    const { getByText } = renderScreen();

    fireEvent.press(getByText('Book a nanny'));

    expect(mockPush).toHaveBeenCalledWith('/(parent)/book/booking-date-picker');
    expect(usePendingPromoStore.getState().pendingPromoCode).toBeNull();
  });

  it('lists every service with what it is, and no Packages', () => {
    const { getByText, queryByText } = renderScreen();
    getByText('Care at home, by the hour');
    getByText('Community');
    getByText('Marketplace');
    getByText('Events');
    getByText('Care Points');
    getByText('1,240 pts');
    expect(queryByText('Packages')).toBeNull();
  });

  it('navigates to each destination', () => {
    const { getByText } = renderScreen();

    fireEvent.press(getByText('Community'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(parent)/(tabs)/community',
      params: { filter: 'All posts' },
    });

    fireEvent.press(getByText('Marketplace'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(parent)/(tabs)/community',
      params: { filter: 'Marketplace' },
    });

    fireEvent.press(getByText('Events'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(parent)/(tabs)/community',
      params: { filter: 'Events' },
    });

    fireEvent.press(getByText('Care Points'));
    expect(mockPush).toHaveBeenCalledWith('/(parent)/rewards');
  });

  it('gates booking and Care Points for guests but leaves browsing open', () => {
    useGuestStore.setState({ isGuest: true });
    const { getByText, queryByText } = renderScreen();

    expect(queryByText('1,240 pts')).toBeNull();

    fireEvent.press(getByText('Book a nanny'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(useRegisterPromptStore.getState().message).toBe(
      'Create your free account to book trusted, vetted nannies.',
    );

    useRegisterPromptStore.setState({ message: null });
    fireEvent.press(getByText('Care Points'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(useRegisterPromptStore.getState().message).toBe(
      'Create your free account to earn Care Points.',
    );

    fireEvent.press(getByText('Community'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(parent)/(tabs)/community',
      params: { filter: 'All posts' },
    });
  });
});
