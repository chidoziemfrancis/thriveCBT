import { api } from '@/lib/axios';

import type { MessagePage } from '@/features/chat/types/chat.types';
import type { CallJoin } from '@/features/checkin/types/checkin.types';
import { toApiError } from '@/lib/api-error';

import type {
  AlertEventBody,
  BookCheckInBody,
  BookingResult,
  CallNoteBody,
  CaseloadItem,
  Conversation,
  MoveCheckInBody,
  ResearcherProfile,
  ResearcherProfileUpdate,
  ResearcherSettings,
  ServerAlert,
  ServerAlertDetail,
  ServerAlertEvent,
  ServerCheckIn,
  ServerPastCall,
  StudentEmergencyContact,
  StudentEpqr,
  StudentMoods,
  StudentPhq9,
  StudentSessions,
  StudentSummary,
} from '../types/researcher.types';

export const researcherKeys = {
  all: ['researcher'] as const,
  profile: () => [...researcherKeys.all, 'profile'] as const,
  settings: () => [...researcherKeys.all, 'settings'] as const,
  students: () => [...researcherKeys.all, 'students'] as const,
  student: (id: string, part: string) => [...researcherKeys.students(), id, part] as const,
  alerts: () => [...researcherKeys.all, 'alerts'] as const,
  alert: (id: string) => [...researcherKeys.alerts(), id] as const,
  checkIns: () => [...researcherKeys.all, 'check-ins'] as const,
  conversations: () => [...researcherKeys.all, 'conversations'] as const,
  thread: (studentId: string) => [...researcherKeys.all, 'chat', studentId] as const,
};

const checkIn = (id: string, part = '') =>
  `/researcher/check-ins/${encodeURIComponent(id)}${part ? `/${part}` : ''}`;

const conversation = (id: string, part: string) =>
  `/researcher/conversations/${encodeURIComponent(id)}/${part}`;

const student = (id: string, part = '') =>
  `/researcher/students/${encodeURIComponent(id)}${part ? `/${part}` : ''}`;

export const researcherService = {
  getProfile: () => api.get<ResearcherProfile>('/researcher/profile').then((r) => r.data),
  updateProfile: (body: ResearcherProfileUpdate) =>
    api.patch<ResearcherProfile>('/researcher/profile', body).then((r) => r.data),
  getSettings: () => api.get<ResearcherSettings>('/researcher/settings').then((r) => r.data),
  saveSettings: (body: ResearcherSettings) =>
    api.put<ResearcherSettings>('/researcher/settings', body).then((r) => r.data),
  listStudents: () =>
    api.get<{ items: CaseloadItem[] }>('/researcher/students').then((r) => r.data.items),
  getSummary: (id: string) => api.get<StudentSummary>(student(id)).then((r) => r.data),
  getPhq9: (id: string) => api.get<StudentPhq9>(student(id, 'phq9')).then((r) => r.data),
  getEpqr: (id: string) =>
    api
      .get<StudentEpqr>(student(id, 'epqr'))
      .then((r) => r.data as StudentEpqr | null)
      .catch((error: unknown) => {
        if (toApiError(error).code === 'NOT_FOUND') return null;
        throw error;
      }),
  getMoods: (id: string) => api.get<StudentMoods>(student(id, 'moods')).then((r) => r.data.items),
  /** Every call is recorded by the server, so only call it when the researcher asks to see it. */
  getEmergencyContact: (id: string) =>
    api.get<StudentEmergencyContact>(student(id, 'emergency-contact')).then((r) => r.data),
  /** Every alert, open and handled, so screens can show a handled alert's record too. */
  listAlerts: () =>
    api
      .get<{ items: ServerAlert[] }>('/researcher/alerts', { params: { status: 'all' } })
      .then((r) => r.data.items),
  getAlert: (id: string) =>
    api.get<ServerAlertDetail>(`/researcher/alerts/${encodeURIComponent(id)}`).then((r) => r.data),
  addAlertEvent: (id: string, body: AlertEventBody) =>
    api
      .post<ServerAlertEvent>(`/researcher/alerts/${encodeURIComponent(id)}/events`, body)
      .then((r) => r.data),
  getSessions: (id: string) =>
    api.get<StudentSessions>(student(id, 'sessions')).then((r) => r.data.items),
  getPastCalls: (id: string) =>
    api.get<{ items: ServerPastCall[] }>(student(id, 'calls')).then((r) => r.data.items),
  /** Booked calls from yesterday to two weeks ahead, the window the call screens show. */
  listCheckIns: () =>
    api.get<{ items: ServerCheckIn[] }>('/researcher/check-ins').then((r) => r.data.items),
  /** A weekly booking comes back as every week's call. */
  bookCheckIn: (body: BookCheckInBody) =>
    api.post<BookingResult>('/researcher/check-ins', body).then((r) => r.data.items),
  moveCheckIn: (id: string, body: MoveCheckInBody) =>
    api.patch<ServerCheckIn>(checkIn(id), body).then((r) => r.data),
  cancelCheckIn: (id: string) => api.delete(checkIn(id)).then(() => undefined),
  joinCheckIn: (id: string) => api.post<CallJoin>(checkIn(id, 'join')).then((r) => r.data),
  saveCallNote: (id: string, body: CallNoteBody) =>
    api.post(checkIn(id, 'note'), body).then(() => undefined),
  listConversations: () =>
    api.get<{ items: Conversation[] }>('/researcher/conversations').then((r) => r.data.items),
  getMessages: (studentId: string, before?: string) =>
    api
      .get<MessagePage>(conversation(studentId, 'messages'), {
        params: before ? { before } : {},
      })
      .then((r) => r.data),
  messagesPath: (studentId: string) => conversation(studentId, 'messages'),
  readConversation: (studentId: string, upTo: string) =>
    api.post(conversation(studentId, 'read'), { upTo }).then(() => undefined),
  setFollowUp: (studentId: string, followUp: boolean) =>
    api.put(conversation(studentId, 'follow-up'), { followUp }).then(() => undefined),
};
