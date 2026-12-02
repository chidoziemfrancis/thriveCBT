import { FieldCipher } from '../../../../shared/crypto/field-cipher.js';
import type { MyCheckInsRepository } from '../repositories/my-check-ins.repository.js';
import { MyCheckInsService } from '../services/my-check-ins.service.js';

const NOW = new Date('2026-12-02T10:40:00Z');

function setup() {
  let feedback: { rating: number | null; note: string | null } | null = null;
  const call = {
    id: 'c1',
    startsAt: new Date('2026-12-02T10:00:00Z'),
    durationMin: 30,
    note: 'See you then',
  };
  const repository = {
    upcoming: vi.fn(async () => [call]),
    find: vi.fn(async (studentId: string, id: string) =>
      studentId === 'kemi' && id === 'c1' ? { ...call, feedback } : null,
    ),
    addFeedback: vi.fn(
      async (
        _id: string,
        data: { rating: number | null; note: string | null },
      ) => {
        feedback = data;
      },
    ),
  };
  const cipher = new FieldCipher(Buffer.alloc(32, 1).toString('base64'));
  return {
    service: new MyCheckInsService(
      repository as unknown as MyCheckInsRepository,
      cipher,
    ),
    repository,
  };
}

describe('MyCheckInsService', () => {
  it('lists the student’s booked calls', async () => {
    const { service } = setup();
    await expect(service.upcoming('kemi', NOW)).resolves.toEqual({
      items: [
        {
          id: 'c1',
          startsAt: '2026-12-02T10:00:00.000Z',
          durationMin: 30,
          note: 'See you then',
        },
      ],
    });
  });

  it('takes feedback once, after the call starts, with the note encrypted', async () => {
    const { service, repository } = setup();
    await expect(
      service.feedback(
        'kemi',
        'c1',
        { rating: 3, note: 'Helpful', callSeconds: 1500 },
        new Date('2026-12-02T09:00:00Z'),
      ),
    ).rejects.toMatchObject({ code: 'CHECKIN_NOT_OPEN' });
    await service.feedback(
      'kemi',
      'c1',
      { rating: 3, note: 'Helpful', callSeconds: 1500 },
      NOW,
    );
    expect(repository.addFeedback.mock.calls[0][1].note).toMatch(/^v1:/);
    await expect(
      service.feedback('kemi', 'c1', { rating: 4, callSeconds: 1500 }, NOW),
    ).rejects.toMatchObject({ code: 'FEEDBACK_ALREADY_SENT' });
  });

  it('answers not found for someone else’s call', async () => {
    const { service } = setup();
    await expect(
      service.feedback('tolu', 'c1', { rating: null, callSeconds: 0 }, NOW),
    ).rejects.toMatchObject({
      code: 'CHECKIN_NOT_FOUND',
    });
  });
});
