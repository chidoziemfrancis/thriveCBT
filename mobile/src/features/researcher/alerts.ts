import type { CaseloadStudent } from './caseload';
import type { ServerAlert } from './types/researcher.types';

export type AlertKind = ServerAlert['kind'];
export type AlertStatus = ServerAlert['status'];

/** A safety alert from the server, with its student, as the researcher screens use it. */
export type StudentAlert = {
  id: string;
  kind: AlertKind;
  student: CaseloadStudent;
  urgent: boolean;
  title: string;
  /** What triggered it, in the student's own words where there are any. */
  quote?: string;
  detail?: string;
  at: string;
  status: AlertStatus;
  /** From the week-8 PHQ-9 rather than the one at sign-up, so its link opens the final answers. */
  final: boolean;
};

/**
 * Joins each server alert to its student. An alert for someone no longer in the caseload is left
 * out, since there's nothing to open.
 */
export function toStudentAlerts(
  alerts: ServerAlert[],
  students: CaseloadStudent[]
): StudentAlert[] {
  const byId = new Map(students.map((s) => [s.id, s]));
  return alerts.flatMap((alert) => {
    const student = byId.get(alert.studentId);
    if (!student) return [];
    return [
      {
        id: alert.id,
        kind: alert.kind,
        student,
        urgent: alert.urgent,
        title: alert.title,
        ...(alert.quote ? { quote: alert.quote } : {}),
        ...(alert.detail ? { detail: alert.detail } : {}),
        at: alert.at,
        status: alert.status,
        final: alert.kind === 'phq9Rise' || /final/i.test(alert.title),
      },
    ];
  });
}

/** Alerts that haven't been handled, urgent first and then newest. */
export function openAlerts(alerts: StudentAlert[]): StudentAlert[] {
  return alerts
    .filter((a) => a.status !== 'handled')
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.at.localeCompare(a.at));
}
