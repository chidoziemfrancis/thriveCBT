export const STUDENT_WITHDRAWN = 'student.withdrawn';

export class StudentWithdrawnEvent {
  constructor(
    readonly studentId: string,
    readonly researcherId: string | null,
  ) {}
}
