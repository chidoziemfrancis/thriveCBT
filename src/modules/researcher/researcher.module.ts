import { Module } from '@nestjs/common';

import { CaseloadRepository } from './caseload/repositories/caseload.repository.js';
import { CaseloadService } from './caseload/services/caseload.service.js';
import { ResearcherController } from './profile/controllers/researcher-profile.controller.js';
import { ResearcherProfileRepository } from './profile/repositories/researcher-profile.repository.js';
import { ResearcherProfileService } from './profile/services/researcher-profile.service.js';
import { ResearcherSettingsRepository } from './settings/repositories/researcher-settings.repository.js';
import { ResearcherSettingsService } from './settings/services/researcher-settings.service.js';

@Module({
  controllers: [ResearcherController],
  providers: [
    ResearcherProfileService,
    ResearcherProfileRepository,
    ResearcherSettingsService,
    ResearcherSettingsRepository,
    CaseloadService,
    CaseloadRepository,
  ],
  exports: [ResearcherSettingsService],
})
export class ResearcherModule {}
