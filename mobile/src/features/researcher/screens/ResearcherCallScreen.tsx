import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import BackButton from '@/components/ui/BackButton';
import Screen from '@/components/ui/Screen';
import { initials } from '@/features/assignment';
import { callMediaProps } from '@/features/checkin/components/CallMedia';
import CallProblem from '@/features/checkin/components/CallProblem';
import CallView, { CALL_AVATAR } from '@/features/checkin/components/CallView';
import { useVideoCall } from '@/features/checkin/hooks/useVideoCall';
import { researcherService } from '@/features/researcher/api/researcher.service';
import StudentAvatar from '@/features/researcher/components/StudentAvatar';
import { useCall } from '@/features/researcher/hooks/useCall';
import { colors, fonts, radius, type } from '@/theme';

// Demo call only: the student "joins" a moment after the researcher, as they would from the lobby.
const DEMO_JOIN_MS = 4000;
const START = { mic: true, cam: true };

export default function ResearcherCallScreen() {
  const [attempt, setAttempt] = useState(0);
  return <ResearcherCall key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

function ResearcherCall({ onRetry }: { onRetry: () => void }) {
  const { callId } = useLocalSearchParams<{ callId: string }>();
  const { researcher, call, student } = useCall(callId);
  const video = useVideoCall(callId, researcherService.joinCheckIn, START);
  const [demoJoined, setDemoJoined] = useState(false);
  const joined = video.phase === 'demo' ? demoJoined : video.otherJoined;

  useEffect(() => {
    if (video.phase !== 'demo') return;
    const timer = setTimeout(() => setDemoJoined(true), DEMO_JOIN_MS);
    return () => clearTimeout(timer);
  }, [video.phase]);

  if (video.phase === 'failed') return <CallProblem error={video.error} onRetry={onRetry} />;

  if (!call || !student) {
    return (
      <Screen>
        <BackButton />
        <Text style={[type.body, styles.missing]}>This call couldn’t be found.</Text>
      </Screen>
    );
  }

  const first = student.name.split(' ')[0];

  return (
    <CallView
      name={student.name}
      photo={<StudentAvatar id={student.id} name={student.name} size={CALL_AVATAR} />}
      status={
        video.phase === 'connecting'
          ? 'Connecting…'
          : !joined
            ? `Waiting for ${first} to join…`
            : video.phase === 'demo'
              ? 'Demo call · live video connects once calls go live'
              : 'Connected'
      }
      connected={joined}
      selfInitials={initials(researcher?.name ?? '')}
      {...callMediaProps(video)}
      onEnd={(seconds) =>
        router.replace({
          pathname: '/researcher/call/[callId]/note',
          params: { callId: call.id, seconds: String(seconds), joined: joined ? '1' : '0' },
        })
      }
      topRight={
        <View style={styles.week}>
          <Text style={styles.weekText}>Week {student.week}</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  missing: { marginTop: 24 },
  week: {
    justifyContent: 'center',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  weekText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onPrimary },
});
