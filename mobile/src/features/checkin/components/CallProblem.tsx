import { StyleSheet, Text, View } from 'react-native';

import FeatureIcon from '@/components/icons/FeatureIcon';
import BackButton from '@/components/ui/BackButton';
import Button from '@/components/ui/Button';
import Screen from '@/components/ui/Screen';
import { type ApiError, CLIENT_ERRORS } from '@/lib/api-error';
import { type } from '@/theme';

const MESSAGES: Record<string, { title: string; body: string }> = {
  CHECKIN_NOT_OPEN: {
    title: 'Not open yet',
    body: 'You can join from 10 minutes before the check-in starts.',
  },
  CHECKIN_ENDED: { title: 'This check-in has finished', body: 'Its booked time is over.' },
  CHECKIN_NOT_FOUND: {
    title: 'Check-in not found',
    body: 'It may have been cancelled or moved. Check your upcoming check-ins.',
  },
  VIDEO_UNAVAILABLE: {
    title: 'Video isn’t working right now',
    body: 'Please try again in a minute.',
  },
  [CLIENT_ERRORS.NETWORK]: {
    title: 'No connection',
    body: 'Check your internet connection and try again.',
  },
};

const FALLBACK = { title: 'Couldn’t join the call', body: 'Please try again.' };

/** Shown when joining fails, in place of the call screen. */
export default function CallProblem({
  error,
  onRetry,
}: {
  error: ApiError | null;
  onRetry?: () => void;
}) {
  const { title, body } = (error && MESSAGES[error.code]) ?? {
    ...FALLBACK,
    body: error?.message ?? FALLBACK.body,
  };
  return (
    <Screen footer={onRetry ? <Button onPress={onRetry}>Try again</Button> : undefined}>
      <BackButton />
      <View style={styles.body}>
        <FeatureIcon name="video" size={96} />
        <Text style={[type.title, styles.center]}>{title}</Text>
        <Text style={[type.body, styles.center]}>{body}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  center: { textAlign: 'center' },
});
