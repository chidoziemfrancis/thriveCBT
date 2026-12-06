import { StyleSheet, Text, View } from 'react-native';

import VideoPlayer from '@/components/media/VideoPlayer';
import { VIDEOS } from '@/config/media';
import { markWelcomeVideoWatched } from '@/features/home/store/welcomeVideoStore';
import { colors, fonts } from '@/theme';

export const WELCOME_VIDEO_TITLE = 'A welcome from the study team';

/** The study team's welcome video, with a short heading above it. */
export default function WelcomeVideoCard({ heading = true }: { heading?: boolean }) {
  return (
    <View style={styles.wrap}>
      {heading && (
        <View style={styles.copy}>
          <Text style={styles.title}>{WELCOME_VIDEO_TITLE}</Text>
          <Text style={styles.body}>Who we are and what the next 8 weeks look like.</Text>
        </View>
      )}
      <VideoPlayer
        uri={VIDEOS.welcome}
        title={WELCOME_VIDEO_TITLE}
        length="3 min"
        aspectRatio={960 / 592}
        onEnded={markWelcomeVideoWatched}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  copy: { gap: 4 },
  title: { fontFamily: fonts.heavy, fontSize: 17, color: colors.ink },
  body: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.inkMuted },
});
