import type { AuditRepository } from '../repositories/audit.repository.js';
import { AuditService } from '../services/audit.service.js';

describe('AuditService', () => {
  it('writes who did what to which record', async () => {
    const repository = { add: vi.fn(async () => ({})) };
    const service = new AuditService(repository as unknown as AuditRepository);
    const entry = {
      actorId: 'grace',
      action: 'emergency_contact.viewed',
      targetType: 'student',
      targetId: 'kemi',
      requestId: 'req-1',
    };
    await service.record(entry);
    expect(repository.add).toHaveBeenCalledWith(entry);
  });

  it('lets a failure stop the caller', async () => {
    const repository = {
      add: vi.fn(async () => Promise.reject(new Error('db down'))),
    };
    const service = new AuditService(repository as unknown as AuditRepository);
    await expect(
      service.record({
        actorId: 'a',
        action: 'x',
        targetType: 't',
        targetId: 'i',
      }),
    ).rejects.toThrow('db down');
  });
});
