import { StyleSheet, Text, View } from 'react-native';

import BackButton from '@/components/ui/BackButton';
import Button from '@/components/ui/Button';
import PageLoader from '@/components/ui/PageLoader';
import Screen from '@/components/ui/Screen';
import type { ApiError } from '@/lib/api-error';
import { colors, fonts } from '@/theme';

/**
 * Shown in place of a student's screen while the researcher's students are still loading, or when
 * loading failed, so the screen never wrongly says the student isn't in their caseload.
 */
export default function StudentLoading({
  error,
  onRetry,
}: {
  error: ApiError | null;
  onRetry: () => void;
}) {
  return (
    <Screen>
      <BackButton />
      {error ? (
        <View style={styles.error}>
          <Text style={styles.message}>{error.message}</Text>
          <Button variant="secondary" onPress={onRetry}>
            Try again
          </Button>
        </View>
      ) : (
        <PageLoader message="Loading student" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', gap: 16 },
  message: { fontFamily: fonts.medium, fontSize: 15, color: colors.inkMuted, textAlign: 'center' },
});
