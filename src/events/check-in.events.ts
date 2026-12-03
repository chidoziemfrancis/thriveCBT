export const CHECK_IN_CHANGED = 'check-in.changed';

export class CheckInChangedEvent {
  constructor(
    readonly studentId: string,
    readonly change: 'booked' | 'moved' | 'cancelled',
    /** More than one when a weekly booking was made. */
    readonly count = 1,
  ) {}
}
