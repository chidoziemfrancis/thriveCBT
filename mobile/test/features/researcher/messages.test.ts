import { describe, expect, it } from '@jest/globals';

import type { Message } from '@/features/chat/chatLogic';
import { mockCaseload } from './fixtures/mockCaseload';
import { inboxRows, inboxTime, unansweredRisk } from '@/features/researcher/messagesLogic';
import type { Conversation } from '@/features/researcher/types/researcher.types';

const now = new Date(2026, 10, 3, 13, 0);

function msg(from: Message['from'], hour: number, flagged?: boolean): Message {
  return {
    id: `${from}${hour}`,
    from,
    text: 'x',
    sentAt: new Date(2026, 10, 3, hour).toISOString(),
    status: 'read',
    flagged,
  };
}

describe('unansweredRisk', () => {
  it('is true until the researcher replies after a risky message', () => {
    expect(unansweredRisk([msg('student', 10, true)])).toBe(true);
    expect(unansweredRisk([msg('student', 10, true), msg('researcher', 11)])).toBe(false);
  });
});

describe('inboxRows', () => {
  const { students } = mockCaseload(now);
  const talk = (
    studentId: string,
    hour: number,
    more: Partial<Conversation> = {}
  ): Conversation => ({
    studentId,
    studentName: null,
    lastMessage: {
      id: `${studentId}-last`,
      from: 'student',
      text: 'x',
      sentAt: new Date(2026, 10, 3, hour).toISOString(),
      readAt: null,
      flagged: false,
    },
    unread: 0,
    flagged: false,
    followUp: false,
    ...more,
  });
  const conversations = [
    talk('s-seyi', 12),
    talk('s-emeka', 9, { unread: 1 }),
    talk('s-tolu', 8, { unread: 2, flagged: true }),
    talk('s-zainab', 11, { unread: 1, followUp: true }),
    { ...talk('s-adaeze', 10), lastMessage: null },
  ];

  it('puts risk first, then follow-up, then unread, then newest, and skips silent chats', () => {
    expect(inboxRows(students, conversations).map((r) => r.student.id)).toEqual([
      's-tolu',
      's-zainab',
      's-emeka',
      's-seyi',
    ]);
  });

  it('filters to unread or follow-up chats', () => {
    expect(inboxRows(students, conversations, 'unread').every((r) => r.unread > 0)).toBe(true);
    expect(inboxRows(students, conversations, 'followUp').map((r) => r.student.id)).toEqual([
      's-zainab',
    ]);
  });
});

describe('inboxTime', () => {
  it('reads like a messaging app', () => {
    expect(inboxTime(new Date(2026, 10, 2, 9).toISOString(), now)).toBe('Yesterday');
    expect(inboxTime(new Date(2026, 9, 20, 9).toISOString(), now)).not.toMatch(/Yesterday/);
  });
});
