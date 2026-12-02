import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import Mascot from '@/components/mascot/Mascot';
import BackButton from '@/components/ui/BackButton';
import { firstName, getMyResearcher, type ResearcherCard } from '@/features/assignment';
import { ResearcherPhoto } from '@/features/assignment';
import { ChatRow, REPLY_HOURS, toChatRows } from '@/features/chat/chatLogic';
import { useChat, useReadChat } from '@/features/chat/hooks/useChat';
import { RESEARCHER_TYPING } from '@/features/chat/hooks/useLiveStudentChat';
import { useTypingSender } from '@/features/chat/hooks/useTypingSender';
import { containsRiskLanguage } from '@/features/chat/riskLanguage';
import ChatComposer from '@/features/chat/components/ChatComposer';
import MessageBubble from '@/features/chat/components/MessageBubble';
import TypingBubble from '@/features/chat/components/TypingBubble';
import { useTyping } from '@/features/chat/store/typingStore';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, type } from '@/theme';

// Shown after a flagged message is visibly sent, so the student sees it went through first.
const SUPPORT_DELAY_MS = 600;

function openers(name: string) {
  return [
    `Hi ${name}, nice to meet you!`,
    'I have a question about this week’s session',
    'Can we move our check-in?',
  ];
}

function Header({ researcher, typing }: { researcher: ResearcherCard; typing: boolean }) {
  return (
    <View style={styles.header}>
      <BackButton />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`About ${researcher.name}`}
        onPress={() => router.push('/my-researcher')}
        style={styles.headerWho}
      >
        <View style={styles.headerAvatar}>
          <ResearcherPhoto researcher={researcher} initialsStyle={styles.headerAvatarText} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.headerName} numberOfLines={1}>
            {researcher.name}
          </Text>
          <Text style={[styles.headerSub, typing && { color: colors.primary }]}>
            {typing ? 'typing…' : REPLY_HOURS}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

function EmptyChat({
  researcher,
  onPick,
}: {
  researcher: ResearcherCard;
  onPick: (text: string) => void;
}) {
  const name = firstName(researcher.name);
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.empty}>
      <View style={styles.emptyAvatar}>
        <ResearcherPhoto researcher={researcher} initialsStyle={styles.emptyAvatarText} />
      </View>
      <Text style={[type.title, styles.center]}>Say hi to {name}</Text>
      <Text style={[type.body, styles.center]}>
        This is your private chat with {name}. Ask anything about the study, your sessions, or how
        your week is going.
      </Text>
      <View style={styles.openers}>
        {openers(name).map((text) => (
          <Pressable
            key={text}
            accessibilityRole="button"
            accessibilityHint="Sends this message"
            onPress={() => onPick(text)}
            style={({ pressed }) => [styles.opener, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <Text style={styles.openerText}>{text}</Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

export default function ChatScreen() {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );
  const { messages, isLoading, error, refetch, hasOlder, loadOlder, send } = useChat({
    live: focused,
  });
  useReadChat(messages, focused);
  const typing = useTyping(RESEARCHER_TYPING);
  const sendTyping = useTypingSender({});
  // Other screens can open the chat with a message ready to send.
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  const [text, setText] = useState(draft ?? '');
  const researcher = useMemo(() => getMyResearcher(), []);

  // Inverted so the newest message sits at the bottom and the list opens scrolled there.
  const rows = useMemo(() => toChatRows(messages).reverse(), [messages]);

  function handleSend(message: string) {
    haptics.tap();
    // Checked here too, so support shows even when the message can't be sent.
    const risky = containsRiskLanguage(message);
    if (risky) setTimeout(() => router.push('/support'), SUPPORT_DELAY_MS);
    send.sendText(message, {
      onSuccess: (saved) => {
        if (saved.flagged && !risky) router.push('/support');
      },
      onError: () => setText(message),
    });
  }

  if (!researcher) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.headerBare}>
          <BackButton />
        </View>
        <View style={styles.empty}>
          <Mascot size={110} mood="calm" />
          <Text style={[type.title, styles.center]}>Chat opens once you’re matched</Text>
          <Text style={[type.body, styles.center]}>
            As soon as you have a researcher, you’ll be able to message them here.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Header researcher={researcher} typing={typing} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {messages.length === 0 && (isLoading || error) ? (
          <View style={styles.empty}>
            {error ? (
              <>
                <Text style={[type.body, styles.center]}>{error.message}</Text>
                <Pressable accessibilityRole="button" onPress={() => void refetch()}>
                  <Text style={styles.retry}>Try again</Text>
                </Pressable>
              </>
            ) : (
              <Text style={[type.body, styles.center]}>Loading your messages…</Text>
            )}
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.flex}>
            <EmptyChat researcher={researcher} onPick={handleSend} />
          </View>
        ) : (
          <FlatList<ChatRow>
            inverted
            data={rows}
            keyExtractor={(row) => row.key}
            contentContainerStyle={styles.list}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              typing ? <TypingBubble name={firstName(researcher.name)} /> : undefined
            }
            onEndReached={hasOlder ? loadOlder : undefined}
            onEndReachedThreshold={0.3}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <Text style={styles.day}>{item.label}</Text>
              ) : (
                <MessageBubble message={item.message} lastInGroup={item.lastInGroup} />
              )
            }
          />
        )}
        {send.isError && <Text style={styles.sendError}>{send.error.message}</Text>}
        <ChatComposer
          onSend={handleSend}
          value={text}
          onChangeText={(next) => {
            setText(next);
            if (next.trim()) sendTyping();
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerBare: { paddingHorizontal: 16, paddingVertical: 10 },
  headerWho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerAvatarText: { fontFamily: fonts.heavy, fontSize: 15, color: colors.lavenderInk },
  headerText: { flex: 1 },
  headerName: { fontFamily: fonts.heavy, fontSize: 17, color: colors.ink },
  headerSub: { fontFamily: fonts.medium, fontSize: 13, color: colors.inkMuted },
  list: { paddingHorizontal: 16, paddingVertical: 12 },
  day: {
    alignSelf: 'center',
    marginVertical: 10,
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.inkMuted,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  emptyAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    overflow: 'hidden',
  },
  emptyAvatarText: { fontFamily: fonts.heavy, fontSize: 30, color: colors.lavenderInk },
  retry: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  sendError: {
    paddingHorizontal: 16,
    paddingTop: 6,
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
  },
  openers: { alignSelf: 'stretch', gap: 8, marginTop: 8 },
  opener: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  openerText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
});
