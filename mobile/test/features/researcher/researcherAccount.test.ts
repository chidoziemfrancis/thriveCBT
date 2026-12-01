import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGet = jest.fn<(url: string) => Promise<{ data: unknown }>>();
const mockPatch = jest.fn<(url: string, body: unknown) => Promise<{ data: unknown }>>();
const mockPut = jest.fn<(url: string, body: unknown) => Promise<{ data: unknown }>>();
jest.mock('@/lib/axios', () => ({
  api: {
    get: (url: string) => mockGet(url),
    patch: (url: string, body: unknown) => mockPatch(url, body),
    put: (url: string, body: unknown) => mockPut(url, body),
  },
}));

import { researcherService } from '@/features/researcher/api/researcher.service';
import { DEFAULT_SETTINGS, withDayHours } from '@/features/researcher/hooks/useResearcherAccount';

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({ data: {} });
  mockPatch.mockReset().mockResolvedValue({ data: {} });
  mockPut.mockReset().mockResolvedValue({ data: {} });
});

describe('researcher account', () => {
  it('starts with weekdays 9 to 5 and both notifications on, like the server', () => {
    expect(DEFAULT_SETTINGS.hours.map((h) => h.on)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(DEFAULT_SETTINGS.hours[1]).toEqual({ on: true, start: 540, end: 1020 });
    expect(DEFAULT_SETTINGS.notify).toEqual({ messages: true, calls: true });
  });

  it('changes one day’s hours and leaves the others', () => {
    const next = withDayHours(DEFAULT_SETTINGS, 6, { on: true, start: 600 });
    expect(next.hours[6]).toEqual({ on: true, start: 600, end: 1020 });
    expect(next.hours.slice(0, 6)).toEqual(DEFAULT_SETTINGS.hours.slice(0, 6));
    expect(DEFAULT_SETTINGS.hours[6].on).toBe(false);
  });

  it('reads and saves the profile and settings at the researcher routes', async () => {
    await researcherService.getProfile();
    await researcherService.updateProfile({ accepting: false });
    await researcherService.saveSettings(DEFAULT_SETTINGS);
    expect(mockGet).toHaveBeenCalledWith('/researcher/profile');
    expect(mockPatch).toHaveBeenCalledWith('/researcher/profile', { accepting: false });
    expect(mockPut).toHaveBeenCalledWith('/researcher/settings', DEFAULT_SETTINGS);
  });
});
