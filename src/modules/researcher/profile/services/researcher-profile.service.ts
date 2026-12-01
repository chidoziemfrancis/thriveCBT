import { Injectable } from '@nestjs/common';

import type { ResearcherProfile } from '../../../../generated/prisma/client.js';
import { AppError } from '../../../../shared/errors/app-error.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import type {
  ResearcherProfileDto,
  UpdateResearcherProfile,
} from '../dto/researcher-profile.dto.js';
import { ResearcherProfileRepository } from '../repositories/researcher-profile.repository.js';

// Photos come later; until then the app shows the researcher's initials.
const toDto = (row: ResearcherProfile): ResearcherProfileDto => ({
  name: row.name,
  title: row.title,
  bio: row.bio,
  photoUrl: null,
  capacity: row.capacity,
  accepting: row.accepting,
  inviteCode: row.inviteCode,
});

@Injectable()
export class ResearcherProfileService {
  constructor(private readonly repository: ResearcherProfileRepository) {}

  async get(userId: string): Promise<ResearcherProfileDto> {
    const row = await this.repository.find(userId);
    if (!row) throw new AppError(COMMON_ERRORS.NOT_FOUND);
    return toDto(row);
  }

  async update(
    userId: string,
    body: UpdateResearcherProfile,
  ): Promise<ResearcherProfileDto> {
    await this.get(userId);
    return toDto(await this.repository.update(userId, body));
  }
}
