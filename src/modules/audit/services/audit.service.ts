import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { AuditRepository } from '../repositories/audit.repository.js';

export type AuditEntry = {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  requestId?: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * A record of who looked at or did something sensitive, and when, so the study can account for
 * it. Callers await it before acting: if the record can't be written, the action doesn't happen.
 */
@Injectable()
export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.repository.add(entry);
  }
}
