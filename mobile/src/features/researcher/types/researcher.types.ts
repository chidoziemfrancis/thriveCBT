import type { BodyOf, ResponseOf } from '@/types/api-helpers';

export type ResearcherProfile = ResponseOf<'/v1/researcher/profile', 'get'>;
export type ResearcherProfileUpdate = BodyOf<'/v1/researcher/profile', 'patch'>;
export type ResearcherSettings = ResponseOf<'/v1/researcher/settings', 'get'>;
