import type { Href } from 'expo-router';

type PushData = { type?: string; studentId?: string; sessionId?: string; checkInId?: string };

/** The screen a tapped push opens; ids only ever come from our own server. */
export function pushRoute(data: unknown, role: string | undefined): Href | null {
  const { type, studentId, sessionId, checkInId } = (data ?? {}) as PushData;
  if (role === 'researcher') {
    switch (type) {
      case 'message':
        return studentId
          ? { pathname: '/researcher/chat/[id]', params: { id: studentId } }
          : '/researcher/messages';
      case 'alert':
        return '/researcher';
      case 'caseload':
        return '/researcher/students';
      case 'checkIn':
        return '/researcher/calls';
      case 'call':
        return checkInId
          ? { pathname: '/researcher/call/[callId]/live', params: { callId: checkInId } }
          : '/researcher/calls';
      default:
        return null;
    }
  }
  if (role !== 'student') return null;
  switch (type) {
    case 'message':
      return '/chat';
    case 'researcher':
      return '/my-researcher';
    case 'session':
      return sessionId ? { pathname: '/session/[id]', params: { id: sessionId } } : '/sessions';
    case 'mood':
    case 'checkIn':
      return '/dashboard';
    case 'call':
      return checkInId ? { pathname: '/call/lobby', params: { checkInId } } : '/dashboard';
    case 'callFeedback':
      return checkInId ? { pathname: '/call/feedback', params: { checkInId } } : '/dashboard';
    case 'finalPhq9':
      return '/end-of-study';
    default:
      return null;
  }
}
