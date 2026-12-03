import type { BodyOf, ResponseOf } from '@/types/api-helpers';

export type ResearcherProfile = ResponseOf<'/v1/researcher/profile', 'get'>;
export type ResearcherProfileUpdate = BodyOf<'/v1/researcher/profile', 'patch'>;
export type ResearcherSettings = ResponseOf<'/v1/researcher/settings', 'get'>;

export type CaseloadItem = ResponseOf<'/v1/researcher/students', 'get'>['items'][number];
export type StudentSummary = ResponseOf<'/v1/researcher/students/{id}', 'get'>;
export type StudentPhq9 = ResponseOf<'/v1/researcher/students/{id}/phq9', 'get'>;
export type StudentEpqr = ResponseOf<'/v1/researcher/students/{id}/epqr', 'get'>;
export type StudentMoods = ResponseOf<'/v1/researcher/students/{id}/moods', 'get'>;
export type StudentEmergencyContact = ResponseOf<
  '/v1/researcher/students/{id}/emergency-contact',
  'get'
>;
export type StudentSessions = ResponseOf<'/v1/researcher/students/{id}/sessions', 'get'>;

/** The signed-in researcher as the screens use it, built from their profile. */
export type Researcher = {
  id: string;
  name: string;
  title: string;
  bio: string;
  inviteCode: string;
  accepting: boolean;
  capacity: number;
  studentCount: number;
};

export type ServerAlert = ResponseOf<'/v1/researcher/alerts', 'get'>['items'][number];
export type ServerAlertDetail = ResponseOf<'/v1/researcher/alerts/{id}', 'get'>;
export type ServerAlertEvent = ServerAlertDetail['events'][number];
export type AlertEventBody = BodyOf<'/v1/researcher/alerts/{id}/events', 'post'>;

export type Conversation = ResponseOf<'/v1/researcher/conversations', 'get'>['items'][number];

export type ServerCheckIn = ResponseOf<'/v1/researcher/check-ins', 'get'>['items'][number];
export type BookCheckInBody = BodyOf<'/v1/researcher/check-ins', 'post'>;
export type BookingResult = ResponseOf<'/v1/researcher/check-ins', 'post', 201>;
export type MoveCheckInBody = BodyOf<'/v1/researcher/check-ins/{id}', 'patch'>;
export type CallNoteBody = BodyOf<'/v1/researcher/check-ins/{id}/note', 'post'>;
export type ServerPastCall = ResponseOf<
  '/v1/researcher/students/{id}/calls',
  'get'
>['items'][number];
