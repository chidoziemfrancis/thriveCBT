import { createStore } from '@/lib/createStore';

const watched = createStore<boolean>('welcome_video_watched', false);

export const markWelcomeVideoWatched = () => watched.set(true);
export const useWelcomeVideoWatched = () => watched.useValue();
