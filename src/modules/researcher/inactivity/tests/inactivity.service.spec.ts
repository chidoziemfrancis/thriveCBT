import type { EventEmitter2 } from '@nestjs/event-emitter';

import type { CaseloadRepository } from '../../caseload/repositories/caseload.repository.js';
import { InactivityService } from '../services/inactivity.service.js';

const NOW = new Date('2026-12-01T09:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function setup() {
  const caseload = {
    matchedStudents: vi.fn(async () => [
      { studentId: 'quiet', assignedAt: day(20) },
      { studentId: 'busy', assignedAt: day(20) },
      { studentId: 'never', assignedAt: day(6) },
      { studentId: 'new', assignedAt: day(1) },
    ]),
    lastActivity: vi.fn(
      async () =>
        new Map([
          ['quiet', day(5)],
          ['busy', day(1)],
        ]),
    ),
  };
  const events = { emitAsync: vi.fn(async () => []) };
  const service = new InactivityService(
    caseload as unknown as CaseloadRepository,
    events as unknown as EventEmitter2,
  );
  return { service, events };
}

describe('InactivityService', () => {
  it('raises a gentle alert for students quiet 5 days or more, counting from matching if never active', async () => {
    const { service, events } = setup();
    await expect(service.raiseInactiveAlerts(NOW)).resolves.toBe(2);
    const raised = events.emitAsync.mock.calls.map(
      (c) =>
        (c as unknown[])[1] as {
          studentId: string;
          kind: string;
          urgent: boolean;
          sourceId: string;
        },
    );
    expect(raised.map((e) => e.studentId)).toEqual(['quiet', 'never']);
    expect(raised[0]).toMatchObject({
      kind: 'INACTIVE',
      urgent: false,
      sourceId: `quiet:${day(5).toISOString()}`,
    });
  });

  it('uses the same source for the same quiet spell, so a rerun raises nothing new', async () => {
    const { service, events } = setup();
    await service.raiseInactiveAlerts(NOW);
    await service.raiseInactiveAlerts(new Date(NOW.getTime() + 86_400_000));
    const sources = events.emitAsync.mock.calls.map(
      (c) => ((c as unknown[])[1] as { sourceId: string }).sourceId,
    );
    expect(new Set(sources).size).toBe(2);
  });
});
