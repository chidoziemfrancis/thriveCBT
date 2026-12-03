import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import FeatureIcon from '@/components/icons/FeatureIcon';
import Button from '@/components/ui/Button';
import { firstName, getMyResearcher } from '@/features/assignment';
import { researcherKeys } from '@/features/researcher/api/researcher.service';
import type { ServerCheckIn } from '@/features/researcher/types/researcher.types';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, type } from '@/theme';

import { useIncomingCall } from '../hooks/useIncomingCall';

/** Not over sign-in, the PIN screen or a call already in progress. */
function hiddenOn(path: string) {
  return path === '/' || path.startsWith('/auth') || path.includes('/call/');
}

/** A card when the other person joins a check-in while the app is open. */
export default function IncomingCall() {
  const { checkInId, role, dismiss } = useIncomingCall();
  const path = usePathname();
  const queryClient = useQueryClient();
  if (!checkInId || hiddenOn(path)) return null;

  let title: string;
  if (role === 'researcher') {
    const call = queryClient
      .getQueryData<ServerCheckIn[]>(researcherKeys.checkIns())
      ?.find((c) => c.id === checkInId);
    title = call?.studentName
      ? `${firstName(call.studentName)} is waiting`
      : 'Your student is waiting';
  } else {
    const researcher = getMyResearcher();
    title = researcher
      ? `${firstName(researcher.name)} is in the call`
      : 'Your researcher is in the call';
  }

  function join() {
    haptics.tap();
    dismiss();
    if (role === 'researcher')
      router.push({ pathname: '/researcher/call/[callId]/live', params: { callId: checkInId! } });
    else router.push({ pathname: '/call/lobby', params: { checkInId: checkInId! } });
  }

  return (
    <SafeAreaView style={styles.wrap} edges={['top']} pointerEvents="box-none">
      <Animated.View
        entering={FadeInUp}
        exiting={FadeOutUp}
        style={styles.card}
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
      >
        <View style={styles.row}>
          <FeatureIcon name="video" size={44} />
          <View style={styles.copy}>
            <Text style={styles.title}>{title}</Text>
            <Text style={type.caption}>Your check-in has started.</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button variant="secondary" onPress={dismiss}>
              Not now
            </Button>
          </View>
          <View style={styles.action}>
            <Button onPress={join}>Join</Button>
          </View>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  card: {
    marginTop: 8,
    padding: 16,
    gap: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});
