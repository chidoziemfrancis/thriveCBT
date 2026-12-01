import { Injectable } from '@nestjs/common';

import { studyWeek } from '../../../users/students/services/students.service.js';
import type { Caseload } from '../dto/caseload.dto.js';
import { CaseloadRepository } from '../repositories/caseload.repository.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Only the researcher's own students, matched to them in assignments; nobody else's.
@Injectable()
export class CaseloadService {
  constructor(private readonly repository: CaseloadRepository) {}

  async list(researcherId: string, now = new Date()): Promise<Caseload> {
    const rows = await this.repository.students(researcherId);
    const ids = rows.map((row) => row.student.id);
    if (ids.length === 0) return { items: [] };

    const [completed, moods, alerts, activity] = await Promise.all([
      this.repository.completedSessions(ids),
      this.repository.moodsSince(ids, new Date(now.getTime() - WEEK_MS)),
      this.repository.alertCounts(researcherId, ids),
      this.repository.lastActivity(ids),
    ]);

    return {
      items: rows.map(({ assignedAt, student }) => {
        const started = student.consents[0]?.agreedAt ?? student.createdAt;
        const mine = alerts.filter((a) => a.studentId === student.id);
        return {
          id: student.id,
          name: student.studentProfile?.name ?? null,
          studyWeek: studyWeek(started, now),
          assignedAt: assignedAt.toISOString(),
          lastActiveAt: activity.get(student.id)?.toISOString() ?? null,
          moodsThisWeek: moods
            .filter((m) => m.studentId === student.id)
            .map((m) => ({ mood: m.mood, at: m.at.toISOString() })),
          openAlerts: {
            total: mine.reduce((sum, a) => sum + a._count._all, 0),
            urgent: mine
              .filter((a) => a.urgent)
              .reduce((sum, a) => sum + a._count._all, 0),
          },
          completed:
            completed.find((c) => c.studentId === student.id)?._count._all ?? 0,
        };
      }),
    };
  }
}
