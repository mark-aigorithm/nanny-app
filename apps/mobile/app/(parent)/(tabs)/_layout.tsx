import { Tabs } from 'expo-router';

import ParentTabBar from '@mobile/components/ParentTabBar';

/**
 * The screens that carry the floating bar (see ROUTE_TO_TAB). `history` makes
 * back walk the tabs she actually visited instead of always jumping to Home.
 * Everything that isn't a tab is a Stack screen in the parent layout above.
 *
 * No scene animation between tabs. The tab navigator drives its fade on the
 * native thread, and an interrupted fade (a quick second tap, a re-render
 * mid-switch) reports its stale value back after the new one has finished,
 * leaving the focused tab fully transparent: a blank page under the bar until
 * the next switch. Each screen's content still eases in through FadeInView,
 * and the bar's indicator still glides.
 */
export default function ParentTabsLayout() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={props => <ParentTabBar {...props} />}
      screenOptions={{ headerShown: false, animation: 'none' }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="services" options={{ title: 'Services' }} />
      <Tabs.Screen name="community" options={{ title: 'Community' }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
      <Tabs.Screen name="bookings" options={{ title: 'Activity' }} />
      <Tabs.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Tabs.Screen name="mother-profile" options={{ title: 'Account' }} />
    </Tabs>
  );
}
