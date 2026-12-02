import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import FeatureIcon from '@/components/icons/FeatureIcon';
import Button from '@/components/ui/Button';
import Screen from '@/components/ui/Screen';
import TextField from '@/components/ui/TextField';
import { firstName, getMyResearcher } from '@/features/assignment';
import { formatDuration } from '@/features/checkin/checkinLogic';
import { useSendCallFeedback } from '@/features/checkin/hooks/useMyCheckIns';
import MoodFace from '@/features/mood/components/MoodFace';
import { MOODS } from '@/features/mood/constants/moods';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, type } from '@/theme';

const NOTHING_TO_SAVE = ['FEEDBACK_ALREADY_SENT', 'CHECKIN_NOT_OPEN'];

export default function CallFeedbackScreen() {
  const { checkInId, seconds: secondsParam = '0' } = useLocalSearchParams<{
    checkInId?: string;
    seconds?: string;
  }>();
  const seconds = Number(secondsParam) || 0;
  const [rating, setRating] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [researcher] = useState(() => getMyResearcher());
  const send = useSendCallFeedback();
  // Already sent, or a test call before the real one starts: nothing more to save.
  const failed = send.error && !NOTHING_TO_SAVE.includes(send.error.code) ? send.error : null;

  function done(withRating: number | null) {
    if (withRating !== null) haptics.success();
    router.replace('/dashboard');
  }

  function finish(withRating: number | null) {
    if (send.isPending) return;
    const text = note.trim();
    // Skipping still sends how long the call lasted, so the team knows it happened.
    if (!checkInId) return done(withRating);
    send.mutate(
      {
        checkInId,
        body: {
          rating: withRating,
          callSeconds: Math.min(4 * 60 * 60, Math.max(0, Math.round(seconds))),
          ...(text ? { note: text } : {}),
        },
      },
      {
        onSuccess: () => done(withRating),
        onError: (error) => {
          if (NOTHING_TO_SAVE.includes(error.code)) done(withRating);
        },
      }
    );
  }

  const name = researcher ? firstName(researcher.name) : 'your researcher';

  return (
    <Screen
      footer={
        <>
          {failed && <Text style={styles.error}>{failed.message}</Text>}
          <Button
            disabled={rating === null}
            loading={send.isPending}
            onPress={() => finish(rating)}
          >
            Done
          </Button>
          <Button variant="ghost" onPress={() => finish(null)}>
            Skip
          </Button>
        </>
      }
    >
      <View style={styles.body}>
        <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
          <FeatureIcon name="heart" size={72} tone="peach" />
          <Text style={type.eyebrow}>Call ended · {formatDuration(seconds)}</Text>
          <Text style={[type.title, styles.center]}>How did that feel?</Text>
          <Text style={[type.body, styles.center]}>
            Only you and the research team see this. It helps {name} support you better.
          </Text>
        </Animated.View>

        <View style={styles.faces} accessibilityRole="radiogroup">
          {MOODS.map((mood, index) => {
            const selected = rating === index;
            return (
              <Pressable
                key={mood.label}
                accessibilityRole="radio"
                accessibilityLabel={mood.label}
                accessibilityState={{ selected }}
                onPress={() => {
                  haptics.tick();
                  setRating(index);
                }}
                style={({ pressed }) => [
                  styles.face,
                  selected && { borderColor: mood.color, backgroundColor: colors.surface },
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}
              >
                <View style={{ opacity: rating === null || selected ? 1 : 0.45 }}>
                  <MoodFace mood={index} size={selected ? 40 : 34} />
                </View>
                <Text style={[styles.faceLabel, selected && { color: colors.ink }]}>
                  {mood.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label="Anything you want to add? (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="What helped, or what could be better"
          multiline
          maxLength={1000}
          style={styles.note}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: 24, gap: 24 },
  header: { alignItems: 'center', gap: 8 },
  center: { textAlign: 'center' },
  faces: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  face: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  faceLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.inkMuted },
  error: { fontFamily: fonts.bold, fontSize: 13, color: colors.danger, textAlign: 'center' },
  note: { height: 100, paddingTop: 14, textAlignVertical: 'top' },
});
