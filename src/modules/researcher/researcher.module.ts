import { Module } from '@nestjs/common';

import { ActivitiesModule } from '../activities/activities.module.js';
import { BeliefsModule } from '../beliefs/beliefs.module.js';
import { CopingModule } from '../coping/coping.module.js';
import { MoodModule } from '../mood/mood.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { ThoughtsModule } from '../thoughts/thoughts.module.js';
import { WellbeingModule } from '../wellbeing/wellbeing.module.js';

import { CaseloadRepository } from './caseload/repositories/caseload.repository.js';
import { CaseloadService } from './caseload/services/caseload.service.js';
import { InactivityService } from './inactivity/services/inactivity.service.js';
import { ResearcherController } from './profile/controllers/researcher-profile.controller.js';
import { ResearcherProfileRepository } from './profile/repositories/researcher-profile.repository.js';
import { ResearcherProfileService } from './profile/services/researcher-profile.service.js';
import { ResearcherSettingsRepository } from './settings/repositories/researcher-settings.repository.js';
import { StudentDetailController } from './students/controllers/student-detail.controller.js';
import { StudentDetailRepository } from './students/repositories/student-detail.repository.js';
import { StudentDetailService } from './students/services/student-detail.service.js';
import { ResearcherSettingsService } from './settings/services/researcher-settings.service.js';

@Module({
  imports: [
    SessionsModule,
    MoodModule,
    ThoughtsModule,
    BeliefsModule,
    ActivitiesModule,
    CopingModule,
    WellbeingModule,
  ],
  controllers: [ResearcherController, StudentDetailController],
  providers: [
    ResearcherProfileService,
    ResearcherProfileRepository,
    ResearcherSettingsService,
    ResearcherSettingsRepository,
    CaseloadService,
    CaseloadRepository,
    StudentDetailService,
    StudentDetailRepository,
    InactivityService,
  ],
  exports: [ResearcherSettingsService, InactivityService],
})
export class ResearcherModule {}
