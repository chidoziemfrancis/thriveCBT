import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  CheckIn,
  checkInPhase,
  countdownLabel,
  formatDuration,
  nextCheckIn,
} from '@/features/checkin/checkinLogic';
import { getCheckInHistory, recordFeedbackSent } from '@/features/checkin/store/feedbackHistory';

const mockMemory = new Map<string, unknown>();
jest.mock('@/lib/storage', () => ({
  readJson: (key: string, fallback: unknown) =>
    mockMemory.has(key) ? mockMemory.get(key) : fallback,
  writeJson: (key: string, value: unknown) => mockMemory.set(key, value),
  removeKey: (key: string) => mockMemory.delete(key),
}));

beforeEach(() => mockMemory.clear());

const start = new Date(2026, 9, 29, 16, 0);
const checkIn: CheckIn = {
  id: 'c1',
  startsAt: start.toISOString(),
  durationMin: 30,
};
const at = (minutesFromStart: number) => new Date(start.getTime() + minutesFromStart * 60_000);

describe('checkInPhase', () => {
  it('opens 10 minutes early and closes when the slot ends', () => {
    expect(checkInPhase(checkIn, at(-11))).toBe('upcoming');
    expect(checkInPhase(checkIn, at(-10))).toBe('joinable');
    expect(checkInPhase(checkIn, at(15))).toBe('joinable');
    expect(checkInPhase(checkIn, at(30))).toBe('joinable');
    expect(checkInPhase(checkIn, at(31))).toBe('ended');
  });
});

describe('nextCheckIn', () => {
  const week = (n: number): CheckIn => ({
    ...checkIn,
    id: `c${n}`,
    startsAt: at(n * 7 * 24 * 60).toISOString(),
  });

  it('picks the soonest call that hasn’t ended, in any order', () => {
    expect(nextCheckIn([week(2), week(0), week(1)], at(-60))?.id).toBe('c0');
    expect(nextCheckIn([week(1), week(0)], at(31))?.id).toBe('c1');
  });

  it('keeps a call that is happening now', () => {
    expect(nextCheckIn([week(0), week(1)], at(20))?.id).toBe('c0');
  });

  it('is null when nothing is booked', () => {
    expect(nextCheckIn([], at(0))).toBeNull();
    expect(nextCheckIn([week(0)], at(31))).toBeNull();
  });
});

describe('countdownLabel', () => {
  it('uses the most natural unit', () => {
    expect(countdownLabel(checkIn.startsAt, at(-12))).toBe('Starts in 12 min');
    expect(countdownLabel(checkIn.startsAt, at(-60))).toBe('Starts in 1 hour');
    expect(countdownLabel(checkIn.startsAt, at(-5 * 60))).toBe('Starts in 5 hours');
    expect(countdownLabel(checkIn.startsAt, at(-2 * 24 * 60))).toBe('Starts in 2 days');
    expect(countdownLabel(checkIn.startsAt, at(1))).toBe('Happening now');
  });
});

describe('formatDuration', () => {
  it('shows minutes and zero-padded seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(1421)).toBe('23:41');
  });
});

describe('feedback history', () => {
  it('remembers each call once', () => {
    recordFeedbackSent('c1');
    recordFeedbackSent('c1');
    recordFeedbackSent('c2');
    expect(getCheckInHistory()).toEqual(['c1', 'c2']);
  });

  it('reads what older versions saved', () => {
    mockMemory.set('checkin_feedback', [{ checkInId: 'old', rating: 3, callSeconds: 60 }]);
    expect(getCheckInHistory()).toEqual(['old']);
  });
});
