const VIDEO_BASE = 'https://irufdgabixjiquphisdo.supabase.co/storage/v1/object/public/videos';

/** Study videos, kept in the public Supabase "videos" bucket. */
export const VIDEOS = {
  welcome: `${VIDEO_BASE}/welcome.mp4`,
  session1: `${VIDEO_BASE}/session1.mp4`,
} as const;
