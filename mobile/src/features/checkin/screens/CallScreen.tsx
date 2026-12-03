import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { LifebuoyIcon } from '@/components/icons';
import { firstName, getMyResearcher, initials, ResearcherPhoto } from '@/features/assignment';
import { checkInsService } from '@/features/checkin/api/checkins.service';
import { callMediaProps } from '@/features/checkin/components/CallMedia';
import CallProblem from '@/features/checkin/components/CallProblem';
import CallView from '@/features/checkin/components/CallView';
import { useVideoCall } from '@/features/checkin/hooks/useVideoCall';
import { getOnboardingData } from '@/features/onboarding/onboardingStore';
import { colors, fonts, radius } from '@/theme';

export default function CallScreen() {
  const [attempt, setAttempt] = useState(0);
  return <StudentCall key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

function StudentCall({ onRetry }: { onRetry: () => void }) {
  const params = useLocalSearchParams<{ checkInId?: string; mic?: string; cam?: string }>();
  const [{ researcher, studentName }] = useState(() => ({
    researcher: getMyResearcher(),
    studentName: getOnboardingData().name ?? '',
  }));
  const micStartsOn = params.mic !== '0';
  const camStartsOn = params.cam !== '0';
  const call = useVideoCall(params.checkInId ?? '', checkInsService.join, {
    mic: micStartsOn,
    cam: camStartsOn,
  });

  if (call.phase === 'failed') return <CallProblem error={call.error} onRetry={onRetry} />;

  const name = researcher ? firstName(researcher.name) : 'your researcher';
  const status =
    call.phase === 'demo'
      ? 'Demo call · live video connects once calls go live'
      : call.phase === 'connecting'
        ? 'Connecting…'
        : call.otherJoined
          ? 'Connected'
          : `Waiting for ${name} to join…`;

  return (
    <CallView
      name={researcher?.name ?? 'Your researcher'}
      photo={<ResearcherPhoto researcher={researcher} initialsStyle={styles.avatarText} />}
      status={status}
      connected={call.phase === 'demo' || call.otherJoined}
      selfInitials={initials(studentName)}
      micStartsOn={micStartsOn}
      camStartsOn={camStartsOn}
      {...callMediaProps(call)}
      onEnd={(seconds) =>
        router.replace({
          pathname: '/call/feedback',
          params: { checkInId: params.checkInId ?? '', seconds: String(seconds) },
        })
      }
      topRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Get help now"
          onPress={() => router.push('/support')}
          style={styles.help}
          hitSlop={8}
        >
          <LifebuoyIcon size={18} color={colors.onPrimary} />
          <Text style={styles.helpText}>Help</Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  avatarText: { fontFamily: fonts.heavy, fontSize: 44, color: colors.lavenderInk },
  help: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
  },
  helpText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onPrimary },
});
