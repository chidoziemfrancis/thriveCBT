import { isTimeZone, localDayAndMinutes } from '../local-time.js';

describe('localDayAndMinutes', () => {
  it('reads the weekday and time where the researcher is', () => {
    // Tuesday 1 December 2026, 08:30 UTC is 09:30 in Lagos.
    expect(
      localDayAndMinutes(new Date('2026-12-01T08:30:00Z'), 'Africa/Lagos'),
    ).toEqual({
      day: 2,
      minutes: 9 * 60 + 30,
    });
    // 23:30 UTC on Tuesday is already Wednesday 00:30 in Lagos.
    expect(
      localDayAndMinutes(new Date('2026-12-01T23:30:00Z'), 'Africa/Lagos'),
    ).toEqual({
      day: 3,
      minutes: 30,
    });
  });

  it('knows real time zones', () => {
    expect(isTimeZone('Africa/Lagos')).toBe(true);
    expect(isTimeZone('Nowhere/Land')).toBe(false);
  });
});
