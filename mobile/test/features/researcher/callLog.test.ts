import { describe, expect, it } from '@jest/globals';

import { callNote } from '@/features/researcher/callLog';
import { callCounts } from '@/features/researcher/caseload';
import { toPastCall } from '@/features/researcher/utils/toCaseloadStudent';

describe('callNote', () => {
  it('rounds the call to whole minutes, at least one', () => {
    expect(callNote({ attended: true, seconds: 24 * 60 + 40 }).minutes).toBe(25);
    expect(callNote({ attended: true, seconds: 5 }).minutes).toBe(1);
  });

  it('never sends more than the server allows', () => {
    expect(callNote({ attended: true, seconds: 5 * 60 * 60 }).minutes).toBe(180);
  });

  it('keeps no length or outcome for a call that didn’t happen', () => {
    expect(callNote({ attended: false, seconds: 90, outcome: 'good' })).toEqual({
      attended: false,
      minutes: 0,
    });
  });

  it('drops a blank note and trims a real one', () => {
    expect(callNote({ attended: true, seconds: 60, note: '   ' })).not.toHaveProperty('note');
    expect(callNote({ attended: true, seconds: 60, note: ' Exam stress ' }).note).toBe(
      'Exam stress'
    );
  });
});

describe('toPastCall', () => {
  const base = {
    id: 'c1',
    startsAt: '2026-11-05T10:00:00.000Z',
    durationMin: 30,
    attended: null,
    minutes: null,
    feedback: null,
    researcherNote: null,
  };

  it('shows a call not written up yet as neither attended nor missed', () => {
    expect(toPastCall(base)).toEqual({
      id: 'c1',
      startsAt: base.startsAt,
      durationMin: 30,
      attended: null,
    });
  });

  it('keeps the length, the student’s feedback and the researcher’s note', () => {
    const call = toPastCall({
      ...base,
      attended: true,
      minutes: 22,
      feedback: { rating: 3, note: 'Helpful' },
      researcherNote: { outcome: 'concerns', text: 'Sleep is worse' },
    });
    expect(call).toMatchObject({
      attended: true,
      minutes: 22,
      feedback: { rating: 3, note: 'Helpful' },
      researcherNote: { outcome: 'concerns', text: 'Sleep is worse' },
    });
  });

  it('leaves out empty parts', () => {
    const call = toPastCall({
      ...base,
      attended: false,
      minutes: 0,
      feedback: { rating: null, note: null },
      researcherNote: { outcome: null, text: null },
    });
    expect(call).not.toHaveProperty('minutes');
    expect(call).not.toHaveProperty('researcherNote');
    expect(call.feedback).toEqual({ rating: null });
  });
});

describe('callCounts', () => {
  it('counts only written-up missed calls as missed', () => {
    const counts = callCounts([
      { startsAt: 'a', attended: true, minutes: 20 },
      { startsAt: 'b', attended: false },
      { startsAt: 'c', attended: null },
    ]);
    expect(counts).toEqual({ total: 3, attended: 2, missed: 1 });
  });
});
