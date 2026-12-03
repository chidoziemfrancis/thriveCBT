import type { PushMessage } from '../../../integrations/push/push.service.js';

export type Push = Omit<PushMessage, 'to'>;

// Shown on a lock screen, so never names, answers, scores or message text. Wording for the study
// team to review before release.
export const PUSH = {
  matched: {
    title: 'You’ve been matched',
    body: 'Your researcher is ready to support you. Open ThriveCBT to say hello.',
    data: { type: 'researcher' },
  },
  sessionOpen: (sessionId: number): Push => ({
    title: 'A new session is ready',
    body: `Session ${sessionId} is open whenever you are.`,
    data: { type: 'session', sessionId: String(sessionId) },
  }),
  mood: {
    title: 'How are you feeling today?',
    body: 'Take a moment to check in with your mood.',
    data: { type: 'mood' },
  },
  checkIn: (change: 'booked' | 'moved' | 'cancelled', count: number): Push => ({
    title:
      change === 'booked'
        ? count > 1
          ? 'Weekly check-ins booked'
          : 'New check-in booked'
        : change === 'moved'
          ? 'Your check-in has moved'
          : 'A check-in was cancelled',
    body: 'Open ThriveCBT to see the details.',
    data: { type: 'checkIn' },
  }),
  checkInSoon: {
    title: 'Check-in in 1 hour',
    body: 'Your video check-in starts in about an hour.',
    data: { type: 'checkIn' },
  },
  checkInOpen: {
    title: 'Your check-in is starting',
    body: 'You can join the call now.',
    data: { type: 'checkIn' },
  },
  messageForStudent: (unread: number): Push => ({
    title: 'New message',
    body:
      unread > 1
        ? `Your researcher sent you ${unread} messages. Open ThriveCBT to read them.`
        : 'Your researcher sent you a message. Open ThriveCBT to read it.',
    data: { type: 'message' },
  }),
  sessionWaiting: (sessionId: number): Push => ({
    title: 'Your session is waiting',
    body: `Session ${sessionId} is still there whenever you have a few minutes.`,
    data: { type: 'session', sessionId: String(sessionId) },
  }),
  finalPhq9: {
    title: 'One last questionnaire',
    body: 'You’ve finished all 8 sessions. Please answer the final questionnaire.',
    data: { type: 'finalPhq9' },
  },
  newStudent: {
    title: 'A new student joined',
    body: 'Open ThriveCBT to see your caseload.',
    data: { type: 'caseload' },
  },
  urgentAlert: {
    title: 'Urgent alert',
    body: 'A student needs your attention. Open ThriveCBT now.',
    data: { type: 'alert' },
    urgent: true,
  },
  alert: {
    title: 'New alert',
    body: 'Open ThriveCBT to see it.',
    data: { type: 'alert' },
  },
  messageForResearcher: (studentId: string, unread: number): Push => ({
    title: 'New message',
    body:
      unread > 1
        ? `A student sent you ${unread} messages. Open ThriveCBT to read them.`
        : 'A student sent you a message. Open ThriveCBT to read it.',
    data: { type: 'message', studentId },
  }),
  unanswered: (studentIds: string[]): Push => ({
    title: 'A message is waiting for a reply',
    body:
      studentIds.length > 1
        ? `${studentIds.length} students have been waiting a day for your reply.`
        : 'A student has been waiting a day for your reply.',
    data:
      studentIds.length === 1
        ? { type: 'message', studentId: studentIds[0] }
        : { type: 'message' },
  }),
  alertStillWaiting: {
    title: 'Urgent alert still waiting',
    body: 'An urgent alert hasn’t been opened for 2 hours. The study lead has been told.',
    data: { type: 'alert' },
    urgent: true,
  },
  callStarted: (checkInId: string): Push => ({
    title: 'Your researcher is in the call',
    body: 'Your check-in has started. Tap to join.',
    data: { type: 'call', checkInId },
  }),
  studentWaiting: (checkInId: string): Push => ({
    title: 'Your student is waiting',
    body: 'They’ve joined the check-in. Tap to join them.',
    data: { type: 'call', checkInId },
  }),
  missedCheckIn: {
    title: 'You missed today’s check-in',
    body: 'That’s okay. Message your researcher to find another time.',
    data: { type: 'message' },
  },
  callFeedback: (checkInId: string): Push => ({
    title: 'How was your check-in?',
    body: 'Tell us in a few seconds. It helps the study.',
    data: { type: 'callFeedback', checkInId },
  }),
  callOpen: {
    title: 'Your check-in is starting',
    body: 'You can join the call now.',
    data: { type: 'checkIn' },
  },
  withdrawn: {
    title: 'A student has left the study',
    body: 'Open ThriveCBT for details.',
    data: { type: 'caseload' },
  },
} satisfies Record<string, Push | ((...args: never[]) => Push)>;
