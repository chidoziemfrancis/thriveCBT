import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RefreshIcon } from '@/components/icons';
import Spinner from '@/components/ui/Spinner';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius } from '@/theme';

type Props = {
  uri: string;
  title: string;
  /** Shown on the cover before the first play, e.g. "3 min". */
  length?: string;
  aspectRatio?: number;
  onEnded?: () => void;
  /** Offered when the video can't load, e.g. the same story as slides. */
  fallback?: { label: string; onPress: () => void };
};

/** A rounded video card with a calm cover; the video is saved on the phone after the first watch. */
export default function VideoPlayer({
  uri,
  title,
  length,
  aspectRatio = 16 / 9,
  onEnded,
  fallback,
}: Props) {
  const [started, setStarted] = useState(false);
  const player = useVideoPlayer({ uri, useCaching: true });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  useEventListener(player, 'playToEnd', () => onEnded?.());

  function start() {
    haptics.tick();
    setStarted(true);
    player.play();
  }

  function retry() {
    haptics.tick();
    player.replace({ uri, useCaching: true });
    if (started) player.play();
  }

  return (
    <View style={[styles.frame, { aspectRatio }]}>
      <VideoView
        style={StyleSheet.absoluteFill}
        player={player}
        nativeControls={started}
        contentFit="contain"
        fullscreenOptions={{ enable: true }}
        allowsPictureInPicture={false}
        accessibilityLabel={title}
      />

      {status === 'error' ? (
        <View style={[StyleSheet.absoluteFill, styles.cover]}>
          <Text style={styles.problem}>
            This video couldn’t load. Check your internet and try again.
          </Text>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={retry} style={styles.pill}>
              <RefreshIcon color={colors.onPrimary} />
              <Text style={styles.pillText}>Try again</Text>
            </Pressable>
            {fallback && (
              <Pressable accessibilityRole="button" onPress={fallback.onPress} style={styles.pill}>
                <Text style={styles.pillText}>{fallback.label}</Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : !started ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${title}`}
          onPress={start}
          style={[StyleSheet.absoluteFill, styles.cover, styles.coverShade]}
        >
          <View style={styles.play}>
            <View style={styles.triangle} />
          </View>
          {length && <Text style={styles.length}>{length}</Text>}
        </Pressable>
      ) : (
        status === 'loading' && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cover]}>
            <Spinner color={colors.onPrimary} label="Loading video" />
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  coverShade: { backgroundColor: 'rgba(31,42,46,0.35)' },
  play: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triangle: {
    marginLeft: 5,
    width: 0,
    height: 0,
    borderTopWidth: 11,
    borderBottomWidth: 11,
    borderLeftWidth: 18,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.primary,
  },
  length: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.onPrimary,
    backgroundColor: 'rgba(31,42,46,0.55)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  problem: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.onPrimary,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  pillText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onPrimary },
});
