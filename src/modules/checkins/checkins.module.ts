import { Module } from '@nestjs/common';

import { ResearcherModule } from '../researcher/researcher.module.js';
import { CheckInsController } from './bookings/controllers/check-ins.controller.js';
import { CheckInsRepository } from './bookings/repositories/check-ins.repository.js';
import { CheckInsService } from './bookings/services/check-ins.service.js';
import { MyCheckInsController } from './student/controllers/my-check-ins.controller.js';
import { MyCheckInsRepository } from './student/repositories/my-check-ins.repository.js';
import { MyCheckInsService } from './student/services/my-check-ins.service.js';

@Module({
  imports: [ResearcherModule],
  controllers: [CheckInsController, MyCheckInsController],
  providers: [
    CheckInsService,
    CheckInsRepository,
    MyCheckInsService,
    MyCheckInsRepository,
  ],
})
export class CheckInsModule {}
