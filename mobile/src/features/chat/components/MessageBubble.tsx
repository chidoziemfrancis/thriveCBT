import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { CheckIcon, ClockIcon, DoubleCheckIcon } from '@/components/icons';
import type { Message, Sender } from '@/features/chat/chatLogic';
import { colors, fonts, radius } from '@/theme';

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const STATUS_LABEL = { sending: 'sending', failed: 'not sent', sent: 'sent', read: 'read' };

function StatusIcon({ status }: { status: Message['status'] }) {
  if (status === 'read') return <DoubleCheckIcon size={15} color={colors.primary} />;
  if (status === 'sent') return <CheckIcon size={12} color={colors.inkFaint} />;
  return <ClockIcon size={12} color={colors.inkFaint} />;
}

function NotSent({
  reason,
  onRetry,
  onDiscard,
}: {
  reason?: string;
  onRetry?: () => void;
  onDiscard?: () => void;
}) {
  return (
    <View style={styles.failed}>
      <Text style={styles.failedText} accessibilityRole="alert">
        {reason ? `Not sent. ${reason}` : 'Not sent'}
      </Text>
      <View style={styles.failedActions}>
        {onRetry && (
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
            <Text style={styles.failedAction}>Try again</Text>
          </Pressable>
        )}
        {onDiscard && (
          <Pressable accessibilityRole="button" onPress={onDiscard} hitSlop={8}>
            <Text style={styles.failedAction}>Delete</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function MessageBubble({
  message,
  lastInGroup,
  viewer = 'student',
  onRetry,
  onDiscard,
}: {
  message: Message;
  lastInGroup: boolean;
  /** Whose side of the chat this is drawn from; their own messages sit on the right. */
  viewer?: Sender;
  onRetry?: (id: string) => void;
  onDiscard?: (id: string) => void;
}) {
  const mine = message.from === viewer;
  // Only the researcher sees the flag, so the student is never made to feel watched mid-chat.
  const showRisk = viewer === 'researcher' && message.from === 'student' && message.flagged;
  const failed = mine && message.status === 'failed';

  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      style={[styles.row, mine ? styles.rowMine : styles.rowTheirs, lastInGroup && styles.gap]}
    >
      <View
        style={[
          styles.bubble,
          mine ? styles.mine : styles.theirs,
          lastInGroup && (mine ? styles.tailMine : styles.tailTheirs),
        ]}
      >
        <Text style={[styles.text, mine && { color: colors.onPrimary }]}>{message.text}</Text>
      </View>
      {showRisk && (
        <View style={styles.risk}>
          <View style={styles.riskDot} />
          <Text style={styles.riskText}>Risk words</Text>
        </View>
      )}

      {failed ? (
        <NotSent
          reason={message.error}
          onRetry={onRetry && (() => onRetry(message.id))}
          onDiscard={onDiscard && (() => onDiscard(message.id))}
        />
      ) : (
        lastInGroup && (
          <View
            style={[styles.meta, mine && styles.metaMine]}
            accessibilityLabel={`${timeOf(message.sentAt)}${mine ? `, ${STATUS_LABEL[message.status]}` : ''}`}
          >
            <Text style={styles.time}>{timeOf(message.sentAt)}</Text>
            {mine && <StatusIcon status={message.status} />}
          </View>
        )
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { maxWidth: '82%', marginTop: 4 },
  risk: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, marginLeft: 4 },
  riskDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger },
  riskText: { fontFamily: fonts.bold, fontSize: 11, color: colors.danger },
  rowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  rowTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  gap: { marginBottom: 8 },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg },
  mine: { backgroundColor: colors.primary },
  theirs: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  tailMine: { borderBottomRightRadius: 6 },
  tailTheirs: { borderBottomLeftRadius: 6 },
  text: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, paddingHorizontal: 4 },
  metaMine: { justifyContent: 'flex-end' },
  time: { fontFamily: fonts.medium, fontSize: 12, color: colors.inkFaint },
  failed: { alignItems: 'flex-end', gap: 4, marginTop: 4, paddingHorizontal: 4 },
  failedText: { fontFamily: fonts.bold, fontSize: 12, color: colors.danger, textAlign: 'right' },
  failedActions: { flexDirection: 'row', gap: 16 },
  failedAction: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
});
