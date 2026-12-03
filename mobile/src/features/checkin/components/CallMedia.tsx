import { StyleSheet } from 'react-native';

import type { VideoCall } from '../hooks/useVideoCall';

/** The live video for CallView; nothing in the demo call, which shows photos instead. */
export function callMediaProps(call: VideoCall) {
  const { MediaView, remote, local } = call;
  if (!MediaView || call.phase !== 'live') return {};
  return {
    // Always mounted so the other person is heard even with their camera off.
    remoteVideo: (
      <MediaView
        videoTrack={remote.video}
        audioTrack={remote.audio}
        objectFit="cover"
        zOrder={0}
        style={StyleSheet.absoluteFill}
      />
    ),
    remoteVideoOn: Boolean(remote.video),
    selfVideo: local.video ? (
      <MediaView
        videoTrack={local.video}
        audioTrack={null}
        mirror
        objectFit="cover"
        zOrder={1}
        style={StyleSheet.absoluteFill}
      />
    ) : undefined,
    onMicChange: call.setMic,
    onCamChange: call.setCam,
    onFlip: call.flip,
  };
}
