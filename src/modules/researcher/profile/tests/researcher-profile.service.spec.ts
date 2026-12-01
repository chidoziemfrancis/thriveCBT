import type { ResearcherProfile } from '../../../../generated/prisma/client.js';
import { updateResearcherProfileSchema } from '../dto/researcher-profile.dto.js';
import type { ResearcherProfileRepository } from '../repositories/researcher-profile.repository.js';
import { ResearcherProfileService } from '../services/researcher-profile.service.js';

function setup(exists = true) {
  let row = {
    userId: 'r1',
    name: 'Grace Bello',
    title: 'PhD student',
    bio: null,
    capacity: 10,
    accepting: true,
    inviteCode: 'GRACE1',
  } as ResearcherProfile;
  const repository = {
    find: vi.fn(async () => (exists ? row : null)),
    update: vi.fn(
      async (_userId: string, data: Partial<ResearcherProfile>) =>
        (row = { ...row, ...data }),
    ),
  };
  return {
    service: new ResearcherProfileService(
      repository as unknown as ResearcherProfileRepository,
    ),
  };
}

describe('ResearcherProfileService', () => {
  it('returns the profile, with no photo until photos arrive', async () => {
    const { service } = setup();
    await expect(service.get('r1')).resolves.toEqual({
      name: 'Grace Bello',
      title: 'PhD student',
      bio: null,
      photoUrl: null,
      capacity: 10,
      accepting: true,
      inviteCode: 'GRACE1',
    });
  });

  it('updates what the researcher may change', async () => {
    const { service } = setup();
    await expect(
      service.update('r1', { accepting: false, bio: 'Hi' }),
    ).resolves.toMatchObject({
      accepting: false,
      bio: 'Hi',
      inviteCode: 'GRACE1',
    });
  });

  it('never lets the researcher change capacity or their invite code', () => {
    expect(updateResearcherProfileSchema.safeParse({}).success).toBe(false);
    expect(
      updateResearcherProfileSchema.parse({
        name: 'G',
        capacity: 99,
        inviteCode: 'X',
      }),
    ).toEqual({ name: 'G' });
  });

  it('says not found for an account without a researcher profile', async () => {
    const { service } = setup(false);
    await expect(service.get('r1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
