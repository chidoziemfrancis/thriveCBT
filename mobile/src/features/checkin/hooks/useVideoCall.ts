import type {
  DailyCall,
  DailyMediaView as DailyMediaViewType,
  DailyParticipant,
  MediaStreamTrack,
} from '@daily-co/react-native-daily-js';
import { useEffect, useRef, useState } from 'react';

import { ApiError, toApiError } from '@/lib/api-error';

import { activeCall } from '../store/activeCall';
import type { CallJoin } from '../types/checkin.types';
import { isDemoRoom, loadVideoSdk } from '../utils/videoSdk';

export const VIDEO_DROPPED = 'VIDEO_DROPPED';

export type CallPhase = 'connecting' | 'demo' | 'live' | 'failed';

export type Tracks = { video: MediaStreamTrack | null; audio: MediaStreamTrack | null };

const NO_TRACKS: Tracks = { video: null, audio: null };

function tracksOf(p: DailyParticipant | undefined): Tracks {
  if (!p) return NO_TRACKS;
  const { video, audio } = p.tracks;
  return {
    video: video.state === 'playable' ? (video.persistentTrack ?? null) : null,
    audio: audio.state === 'playable' ? (audio.persistentTrack ?? null) : null,
  };
}

/** Joins a check-in's video room through the server, or falls back to the demo call. */
export function useVideoCall(
  checkInId: string,
  join: (id: string) => Promise<CallJoin>,
  start: { mic: boolean; cam: boolean }
) {
  const [phase, setPhase] = useState<CallPhase>('connecting');
  const [error, setError] = useState<ApiError | null>(null);
  const [local, setLocal] = useState<Tracks>(NO_TRACKS);
  const [remote, setRemote] = useState<Tracks>(NO_TRACKS);
  const [otherJoined, setOtherJoined] = useState(false);
  const [MediaView, setMediaView] = useState<typeof DailyMediaViewType | null>(null);
  const callRef = useRef<DailyCall | null>(null);
  const [startWith] = useState(start);

  useEffect(() => {
    let cancelled = false;
    activeCall.set(checkInId);

    async function connect() {
      try {
        const room = await join(checkInId);
        if (cancelled) return;
        if (isDemoRoom(room.roomUrl)) return setPhase('demo');
        const { default: Daily, DailyMediaView } = await loadVideoSdk();
        if (cancelled) return;
        const call = Daily.createCallObject();
        callRef.current = call;
        const refresh = () => {
          const everyone = call.participants();
          const other = Object.values(everyone).find((p) => !p.local);
          setLocal(tracksOf(everyone.local));
          setRemote(tracksOf(other));
          setOtherJoined(Boolean(other));
        };
        call
          .on('joined-meeting', refresh)
          .on('participant-joined', refresh)
          .on('participant-updated', refresh)
          .on('participant-left', refresh)
          .on('track-started', refresh)
          .on('track-stopped', refresh)
          .on('error', () => {
            setError(new ApiError(VIDEO_DROPPED, 'The call dropped. Try joining again.'));
            setPhase('failed');
          });
        setMediaView(() => DailyMediaView);
        await call.join({
          url: room.roomUrl,
          token: room.token,
          startAudioOff: !startWith.mic,
          startVideoOff: !startWith.cam,
        });
        if (!cancelled) setPhase('live');
      } catch (err) {
        if (cancelled) return;
        setError(toApiError(err));
        setPhase('failed');
      }
    }

    void connect();
    return () => {
      cancelled = true;
      if (activeCall.get() === checkInId) activeCall.set(null);
      const call = callRef.current;
      callRef.current = null;
      if (call) void call.leave().finally(() => call.destroy());
    };
  }, [checkInId, join, startWith]);

  return {
    phase,
    error,
    local,
    remote,
    otherJoined,
    MediaView,
    setMic: (on: boolean) => callRef.current?.setLocalAudio(on),
    setCam: (on: boolean) => callRef.current?.setLocalVideo(on),
    flip: () => void callRef.current?.cycleCamera(),
  };
}

export type VideoCall = ReturnType<typeof useVideoCall>;
