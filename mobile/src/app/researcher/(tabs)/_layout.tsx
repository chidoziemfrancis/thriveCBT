import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatIcon, HomeIcon, UsersIcon } from '@/components/icons';
import { useAppBadge, usePushOpen } from '@/features/notifications';
import { useKeepTimeZone } from '@/features/researcher/hooks/useResearcherAccount';
import { useConversations } from '@/features/researcher/hooks/useConversations';
import { useLiveResearcherChat } from '@/features/researcher/hooks/useLiveResearcherChat';
import { haptics } from '@/lib/haptics';
import { colors, fonts } from '@/theme';

// The same bar as the student side, so both halves of the app feel like one product.
const TAB_BAR_HEIGHT = 60;

export default function ResearcherTabsLayout() {
  const insets = useSafeAreaInsets();
  // The tabs stay mounted while the researcher is signed in, so this runs once for the session.
  useKeepTimeZone();
  useLiveResearcherChat();
  const unread = (useConversations().data ?? []).reduce((sum, c) => sum + c.unread, 0);
  usePushOpen();
  useAppBadge(unread);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom || 8,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 2,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
      screenListeners={{ tabPress: () => haptics.tick() }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: ({ color }) => <HomeIcon color={color} /> }}
      />
      <Tabs.Screen
        name="students"
        options={{ title: 'Students', tabBarIcon: ({ color }) => <UsersIcon color={color} /> }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: ({ color }) => <ChatIcon size={24} color={color} />,
          tabBarBadge: unread || undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primary,
            fontFamily: fonts.bold,
            fontSize: 11,
          },
        }}
      />
    </Tabs>
  );
}
