import type { Message } from '@/features/chat/chatLogic';

import { toMessage } from '@/features/chat/utils/messagePages';

import type { CaseloadStudent } from './caseload';
import type { Conversation } from './types/researcher.types';

export type InboxFilter = 'all' | 'unread' | 'followUp';

/** Short replies researchers send often, editable before sending. */
export const QUICK_REPLIES = [
  'Just checking in, how are you doing?',
  'How did this week’s session go?',
  'Would a call this week help?',
  'Thank you for telling me.',
];

/** A message with risk words that the researcher hasn't replied to yet. */
export function unansweredRisk(thread: Message[]): boolean {
  const lastReply = [...thread].reverse().find((m) => m.from === 'researcher');
  const since = lastReply ? new Date(lastReply.sentAt).getTime() : 0;
  return thread.some(
    (m) => m.from === 'student' && m.flagged && new Date(m.sentAt).getTime() > since
  );
}

export type InboxRow = {
  student: CaseloadStudent;
  last: Message | undefined;
  unread: number;
  risk: boolean;
  followUp: boolean;
};

/** Risk first, then follow-up, then unread, then newest; only students who have talked. */
export function inboxRows(
  students: CaseloadStudent[],
  conversations: Conversation[],
  filter: InboxFilter = 'all'
): InboxRow[] {
  const byId = new Map(students.map((s) => [s.id, s]));
  return conversations
    .flatMap((c): InboxRow[] => {
      const student = byId.get(c.studentId);
      if (!student || !c.lastMessage) return [];
      return [
        {
          student,
          last: toMessage(c.lastMessage),
          unread: c.unread,
          risk: c.flagged,
          followUp: c.followUp,
        },
      ];
    })
    .filter((row) => filter !== 'unread' || row.unread > 0)
    .filter((row) => filter !== 'followUp' || row.followUp)
    .sort(
      (a, b) =>
        Number(b.risk) - Number(a.risk) ||
        Number(b.followUp) - Number(a.followUp) ||
        Number(b.unread > 0) - Number(a.unread > 0) ||
        (b.last?.sentAt ?? '').localeCompare(a.last?.sentAt ?? '')
    );
}

/** The time for today, "Yesterday", or a short date, like a messaging app's list. */
export function inboxTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
      86_400_000
  );
  if (days === 0) return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: 'short' });
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
