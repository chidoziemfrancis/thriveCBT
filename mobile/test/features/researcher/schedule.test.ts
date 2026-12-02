import { describe, expect, it } from '@jest/globals';

import type { Call } from '@/features/researcher/caseload';
import {
  DEFAULT_HOURS,
  bookableDays,
  hoursSummary,
  dayLabel,
  openCalls,
  slotsForDay,
  upcomingByDay,
} from '@/features/researcher/schedule';

// Tuesday 3 November 2026, 1pm.
const now = new Date(2026, 10, 3, 13, 0);

function call(id: string, day: number, hour: number, minute = 0): Call {
  return {
    id,
    studentId: 's1',
    startsAt: new Date(2026, 10, day, hour, minute).toISOString(),
    durationMin: 30,
  };
}

describe('openCalls', () => {
  const server = (id: string, day: number, noted = false) => ({
    id,
    studentId: 's1',
    studentName: 'Tolu',
    startsAt: new Date(2026, 10, day, 10).toISOString(),
    durationMin: 30,
    note: null,
    weekly: true,
    noted,
  });

  it('keeps calls not yet written up, soonest first, in the shape the screens use', () => {
    const calls = openCalls([server('later', 6), server('done', 2, true), server('soon', 4)]);
    expect(calls.map((c) => c.id)).toEqual(['soon', 'later']);
    expect(calls[0]).toEqual({
      id: 'soon',
      studentId: 's1',
      startsAt: server('soon', 4).startsAt,
      durationMin: 30,
      weekly: true,
    });
  });

  it('keeps the researcher’s note for the student', () => {
    expect(openCalls([{ ...server('a', 5), note: 'Week 2' }])[0].note).toBe('Week 2');
  });
});

describe('bookableDays', () => {
  it('offers working days only, starting today', () => {
    const days = bookableDays(now);
    expect(days[0]).toEqual(new Date(2026, 10, 3));
    expect(days.every((d) => DEFAULT_HOURS[d.getDay()].on)).toBe(true);
    expect(days).toHaveLength(10);
  });
});

describe('slotsForDay', () => {
  it('offers half-hour slots in working hours, skipping ones already started today', () => {
    const slots = slotsForDay(new Date(2026, 10, 3), [], now);
    expect(slots[0].start).toEqual(new Date(2026, 10, 3, 13, 30));
    expect(slots[slots.length - 1].start).toEqual(new Date(2026, 10, 3, 16, 30));
  });

  it('marks slots that overlap a call as taken, so nothing is double-booked', () => {
    const day = new Date(2026, 10, 4);
    const slots = slotsForDay(day, [call('c1', 4, 10, 15)], now);
    const taken = slots
      .filter((s) => s.taken)
      .map((s) => s.start.getHours() * 60 + s.start.getMinutes());
    expect(taken).toEqual([10 * 60, 10 * 60 + 30]);
  });

  it('lets a call being moved ignore its own slot', () => {
    const slots = slotsForDay(new Date(2026, 10, 4), [call('c1', 4, 10)], now, 'c1');
    expect(slots.some((s) => s.taken)).toBe(false);
  });
});

describe('upcomingByDay', () => {
  it('groups calls that are not over by day, earliest first', () => {
    const groups = upcomingByDay(
      [call('a', 5, 9), call('past', 3, 9), call('b', 3, 15), call('c', 5, 8)],
      now
    );
    expect(groups.map((g) => g.date.getDate())).toEqual([3, 5]);
    expect(groups[1].calls.map((c) => c.id)).toEqual(['c', 'a']);
  });

  it('leaves out calls beyond the window', () => {
    expect(upcomingByDay([call('far', 30, 9)], now)).toEqual([]);
  });
});

describe('dayLabel', () => {
  it('reads as today, tomorrow or a date', () => {
    expect(dayLabel(new Date(2026, 10, 3, 18), now)).toBe('Today');
    expect(dayLabel(new Date(2026, 10, 4, 9), now)).toBe('Tomorrow');
    expect(dayLabel(new Date(2026, 10, 6, 9), now)).not.toMatch(/Today|Tomorrow/);
  });
});

describe('custom hours', () => {
  const hours = {
    ...DEFAULT_HOURS,
    2: { on: true, start: 13 * 60, end: 15 * 60 },
    3: { on: false, start: 9 * 60, end: 17 * 60 },
    6: { on: true, start: 10 * 60, end: 12 * 60 },
  };

  it('only offers days that are switched on', () => {
    const days = bookableDays(now, hours).map((d) => d.getDay());
    expect(days).not.toContain(3);
    expect(days).toContain(6);
  });

  it('offers slots within that day’s hours that finish by the end', () => {
    const slots = slotsForDay(new Date(2026, 10, 10), [], now, undefined, hours);
    expect(slots.map((s) => s.start.getHours() * 60 + s.start.getMinutes())).toEqual([
      780, 810, 840, 870,
    ]);
  });

  it('offers nothing on a day switched off', () => {
    expect(slotsForDay(new Date(2026, 10, 11), [], now, undefined, hours)).toEqual([]);
  });

  it('summarises the week', () => {
    expect(hoursSummary(DEFAULT_HOURS)).toMatch(/–.*·.*–/);
    expect(hoursSummary(hours)).toMatch(/Varies/);
    expect(
      hoursSummary(
        Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { on: false, start: 0, end: 0 }]))
      )
    ).toBe('Not available');
  });
});
