import { Injectable } from '@nestjs/common';

import {
  AssignmentMethod,
  Phq9Kind,
  type Phq9Result,
} from '../../../../generated/prisma/client.js';
import { AppError } from '../../../../shared/errors/app-error.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import { PlannedActivitiesService } from '../../../activities/services/planned-activities.service.js';
import { phq9Band } from '../../../assessments/phq9/services/phq9.service.js';
import { PositiveEntriesService } from '../../../beliefs/services/positive-entries.service.js';
import { StressLogService } from '../../../coping/stress-log/services/stress-log.service.js';
import { ToolkitService } from '../../../coping/toolkit/services/toolkit.service.js';
import { MoodService } from '../../../mood/services/mood.service.js';
import { SessionsService } from '../../../sessions/services/sessions.service.js';
import { ThoughtRecordsService } from '../../../thoughts/services/thought-records.service.js';
import { studyWeek } from '../../../users/students/services/students.service.js';
import { AuditService } from '../../../audit/services/audit.service.js';
import { EmergencyContactService } from '../../../wellbeing/emergency-contact/services/emergency-contact.service.js';
import { WellPlanService } from '../../../wellbeing/well-plan/services/well-plan.service.js';
import { CaseloadRepository } from '../../caseload/repositories/caseload.repository.js';
import type {
  StudentCoping,
  StudentEmergencyContact,
  StudentEpqr,
  StudentPhq9,
  StudentSummary,
  StudentWellPlan,
} from '../dto/student-detail.dto.js';
import { StudentDetailRepository } from '../repositories/student-detail.repository.js';

const live = <T extends { deletedAt: string | null }>(items: T[]) =>
  items.filter((item) => item.deletedAt === null);

const score = (row: Phq9Result | undefined) =>
  row
    ? {
        score: row.score,
        band: phq9Band(row.score),
        takenAt: row.takenAt.toISOString(),
      }
    : null;

/**
 * What a researcher sees about one of their own students, read-only. Asking about anyone else's
 * student answers NOT_FOUND, so researchers can't find out who is in the study. The journal is
 * never included: it stays private to the student.
 */
@Injectable()
export class StudentDetailService {
  constructor(
    private readonly repository: StudentDetailRepository,
    private readonly caseload: CaseloadRepository,
    private readonly sessionData: SessionsService,
    private readonly moodData: MoodService,
    private readonly thoughts: ThoughtRecordsService,
    private readonly positive: PositiveEntriesService,
    private readonly activityData: PlannedActivitiesService,
    private readonly toolkit: ToolkitService,
    private readonly stress: StressLogService,
    private readonly wellPlanData: WellPlanService,
    private readonly contacts: EmergencyContactService,
    private readonly audit: AuditService,
  ) {}

  /** Throws NOT_FOUND unless this is the researcher's own student. */
  private async mine(researcherId: string, studentId: string) {
    const match = await this.repository.match(researcherId, studentId);
    if (!match) throw new AppError(COMMON_ERRORS.NOT_FOUND);
    return match;
  }

  async summary(
    researcherId: string,
    studentId: string,
    now = new Date(),
  ): Promise<StudentSummary> {
    const { assignedAt, method, student } = await this.mine(
      researcherId,
      studentId,
    );
    const [results, done, activity] = await Promise.all([
      this.repository.phq9(studentId),
      this.repository.sessionsDone(studentId),
      this.caseload.lastActivity([studentId]),
    ]);
    const baseline = results.find((r) => r.kind === Phq9Kind.BASELINE);
    const final = results.find((r) => r.kind === Phq9Kind.FINAL);
    const started = student.consents[0]?.agreedAt ?? null;
    return {
      id: student.id,
      name: student.studentProfile?.name ?? null,
      studyWeek: studyWeek(started ?? student.createdAt, now),
      startedAt: started?.toISOString() ?? null,
      assignedAt: assignedAt.toISOString(),
      method: method === AssignmentMethod.INVITE ? 'invite' : 'random',
      lastActiveAt: activity.get(studentId)?.toISOString() ?? null,
      sessionsDone: done,
      phq9: {
        baseline: score(baseline),
        final: score(final),
        change: baseline && final ? final.score - baseline.score : null,
      },
    };
  }

  async phq9(researcherId: string, studentId: string): Promise<StudentPhq9> {
    await this.mine(researcherId, studentId);
    const results = await this.repository.phq9(studentId);
    const withAnswers = (kind: Phq9Kind) => {
      const row = results.find((r) => r.kind === kind);
      return row ? { ...score(row)!, answers: row.answers } : null;
    };
    return {
      baseline: withAnswers(Phq9Kind.BASELINE),
      final: withAnswers(Phq9Kind.FINAL),
    };
  }

  async epqr(researcherId: string, studentId: string): Promise<StudentEpqr> {
    await this.mine(researcherId, studentId);
    const row = await this.repository.epqr(studentId);
    if (!row) throw new AppError(COMMON_ERRORS.NOT_FOUND);
    return {
      answers: row.answers,
      scores: {
        P: row.psychoticism,
        E: row.extraversion,
        N: row.neuroticism,
        L: row.lie,
      },
      wishedDead: row.wishedDead,
      takenAt: row.takenAt.toISOString(),
    };
  }

  async moods(researcherId: string, studentId: string) {
    await this.mine(researcherId, studentId);
    return { items: live((await this.moodData.list(studentId, {})).items) };
  }

  async sessions(researcherId: string, studentId: string) {
    await this.mine(researcherId, studentId);
    return { items: (await this.sessionData.list(studentId, {})).items };
  }

  async thoughtRecords(researcherId: string, studentId: string) {
    await this.mine(researcherId, studentId);
    return { items: live((await this.thoughts.list(studentId, {})).items) };
  }

  async activities(researcherId: string, studentId: string) {
    await this.mine(researcherId, studentId);
    return { items: live((await this.activityData.list(studentId, {})).items) };
  }

  async positiveEntries(researcherId: string, studentId: string) {
    await this.mine(researcherId, studentId);
    return { items: live((await this.positive.list(studentId, {})).items) };
  }

  async coping(
    researcherId: string,
    studentId: string,
  ): Promise<StudentCoping> {
    await this.mine(researcherId, studentId);
    const [cards, uses, entries, parts] = await Promise.all([
      this.toolkit.listItems(studentId, {}),
      this.toolkit.listUses(studentId, {}),
      this.stress.list(studentId, {}),
      this.repository.crisisPlanParts(studentId),
    ]);
    return {
      toolkit: live(cards.items).map((item) => item.cardId),
      toolUses: live(uses.items),
      stressEntries: live(entries.items),
      crisisPlanParts: parts,
    };
  }

  async wellPlan(
    researcherId: string,
    studentId: string,
  ): Promise<StudentWellPlan> {
    await this.mine(researcherId, studentId);
    const [plan] = (await this.wellPlanData.list(studentId, {})).items;
    if (!plan) return { plan: null };
    const { updatedAt: _updated, deletedAt: _deleted, ...content } = plan;
    return { plan: content };
  }

  /**
   * Someone else's name and number, given in trust for emergencies. Every look is written to the
   * audit log first, whether or not there's a contact, so the study can account for each one; if
   * the record can't be written, the contact isn't shown.
   */
  async emergencyContact(
    researcherId: string,
    studentId: string,
    requestId?: string,
  ): Promise<StudentEmergencyContact> {
    await this.mine(researcherId, studentId);
    const [item] = (await this.contacts.list(studentId, {})).items;
    const contact = item && !item.deletedAt ? item : null;
    await this.audit.record({
      actorId: researcherId,
      action: 'emergency_contact.viewed',
      targetType: 'student',
      targetId: studentId,
      requestId,
      metadata: { found: contact !== null },
    });
    if (!contact) throw new AppError(COMMON_ERRORS.NOT_FOUND);
    return {
      name: contact.name,
      relationship: contact.relationship,
      phone: contact.phone,
    };
  }
}
