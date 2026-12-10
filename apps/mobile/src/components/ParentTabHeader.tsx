import React from 'react';
import type { ReactNode } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import NotificationBellButton from '@mobile/components/NotificationBellButton';
import { Avatar, BrandLogo } from '@mobile/components/ui';
import { useGuestGate } from '@mobile/hooks/useGuestGate';
import { useUserProfileStore } from '@mobile/store/userProfileStore';
import {
  colors,
  spacing,
  screenPadding,
  STATUS_BAR_HEIGHT,
  HEADER_HEIGHT,
} from '@mobile/theme';

interface ParentTabHeaderProps {
  bottomContent?: ReactNode;
}

export const PARENT_TAB_HEADER_HEIGHT = HEADER_HEIGHT;

export default function ParentTabHeader({ bottomContent }: ParentTabHeaderProps) {
  const router = useRouter();
  const profile = useUserProfileStore((s) => s.profile);
  const { gate } = useGuestGate();

  const openProfile = () => {
    router.push('/(parent)/(tabs)/mother-profile' as never);
  };

  return (
    <View style={styles.header} pointerEvents="box-none">
      <View style={styles.headerRow}>
        <BrandLogo />
        <View style={styles.headerRight}>
          <NotificationBellButton iconSize={20} iconColor={colors.textPrimary} />
          <Pressable
            onPress={gate(openProfile, 'Create your free account to set up your profile.')}
          >
            <Avatar
              uri={profile?.avatarUrl ?? undefined}
              size="sm"
              fallbackInitial={profile?.firstName?.[0]}
              borderWidth={1}
              borderColor={colors.warmBorder}
            />
          </Pressable>
        </View>
      </View>
      {bottomContent}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // Blend with the cream page background (matches NannyTabHeader + StackHeader)
    // rather than a distinct taupe band — a clean, airy home header à la
    // Instagram/Airbnb, and consistent chrome across the app.
    backgroundColor: colors.background,
    zIndex: 100,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding,
    // xs + the 40dp logo + md = the 56dp row HEADER_HEIGHT promises.
    paddingTop: STATUS_BAR_HEIGHT + spacing.xs,
    paddingBottom: spacing.md,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
