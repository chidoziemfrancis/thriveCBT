export const CALL_JOINED = 'call.joined';

export class CallJoinedEvent {
  constructor(
    readonly checkInId: string,
    readonly studentId: string,
    readonly researcherId: string,
    readonly by: 'student' | 'researcher',
    /** The other person had already joined. */
    readonly otherJoined: boolean,
    /** This person's first join, not a rejoin after a dropped connection. */
    readonly first: boolean,
  ) {}
}
