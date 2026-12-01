import { api } from '@/lib/axios';

import type {
  ResearcherProfile,
  ResearcherProfileUpdate,
  ResearcherSettings,
} from '../types/researcher.types';

export const researcherKeys = {
  all: ['researcher'] as const,
  profile: () => [...researcherKeys.all, 'profile'] as const,
  settings: () => [...researcherKeys.all, 'settings'] as const,
};

export const researcherService = {
  getProfile: () => api.get<ResearcherProfile>('/researcher/profile').then((r) => r.data),
  updateProfile: (body: ResearcherProfileUpdate) =>
    api.patch<ResearcherProfile>('/researcher/profile', body).then((r) => r.data),
  getSettings: () => api.get<ResearcherSettings>('/researcher/settings').then((r) => r.data),
  saveSettings: (body: ResearcherSettings) =>
    api.put<ResearcherSettings>('/researcher/settings', body).then((r) => r.data),
};
