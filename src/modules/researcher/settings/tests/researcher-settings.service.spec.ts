import type { ResearcherSettings } from '../../../../generated/prisma/client.js';
import { researcherSettingsSchema } from '../dto/researcher-settings.dto.js';
import type { ResearcherSettingsRepository } from '../repositories/researcher-settings.repository.js';
import { ResearcherSettingsService } from '../services/researcher-settings.service.js';

function setup() {
  let row: ResearcherSettings | null = null;
  const repository = {
    find: vi.fn(async () => row),
    save: vi.fn(async (userId: string, data: Partial<ResearcherSettings>) => {
      row = {
        userId,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as ResearcherSettings;
      return row;
    }),
  };
  return {
    service: new ResearcherSettingsService(
      repository as unknown as ResearcherSettingsRepository,
    ),
  };
}

describe('ResearcherSettingsService', () => {
  it('starts with weekdays 9 to 5 and both notifications on', async () => {
    const { service } = setup();
    const settings = await service.get('r1');
    expect(settings.notify).toEqual({ messages: true, calls: true });
    expect(settings.timeZone).toBe('Africa/Lagos');
    expect(settings.hours[0]).toEqual({ on: false, start: 540, end: 1020 });
    expect(settings.hours[1]).toEqual({ on: true, start: 540, end: 1020 });
  });

  it('saves new hours and switches', async () => {
    const { service } = setup();
    const hours = (await service.get('r1')).hours.map((h, i) =>
      i === 6 ? { ...h, on: true } : h,
    );
    await service.save('r1', {
      hours,
      notify: { messages: false, calls: true },
      timeZone: 'Africa/Lagos',
    });
    await expect(service.get('r1')).resolves.toMatchObject({
      notify: { messages: false, calls: true },
    });
    await expect(service.hours('r1')).resolves.toHaveLength(7);
  });

  it('needs seven days, each ending after it starts', () => {
    const day = { on: true, start: 540, end: 1020 };
    const notify = { messages: true, calls: true };
    expect(
      researcherSettingsSchema.safeParse({ hours: Array(6).fill(day), notify })
        .success,
    ).toBe(false);
    expect(
      researcherSettingsSchema.safeParse({
        hours: Array(7).fill({ ...day, end: 500 }),
        notify,
      }).success,
    ).toBe(false);
    expect(
      researcherSettingsSchema.safeParse({
        hours: Array(7).fill({ ...day, on: false, end: 500 }),
        notify,
      }).success,
    ).toBe(true);
  });
});
