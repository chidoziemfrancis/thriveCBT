import { Global, Module } from '@nestjs/common';

import { AuditRepository } from './repositories/audit.repository.js';
import { AuditService } from './services/audit.service.js';

@Global()
@Module({
  providers: [AuditService, AuditRepository],
  exports: [AuditService],
})
export class AuditModule {}
