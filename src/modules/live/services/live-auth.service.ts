import type { IncomingMessage } from 'node:http';

import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { UserStatus } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import type { AuthRole, AuthUser } from '../../../shared/types/auth-user.js';

const ROLES: AuthRole[] = ['student', 'researcher', 'lead'];

@Injectable()
export class LiveAuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  // Browsers can't set headers on a WebSocket, so the token may also come as ?token=.
  private token(request: IncomingMessage): string | undefined {
    const [scheme, header] = (request.headers.authorization ?? '').split(' ');
    if (scheme === 'Bearer' && header) return header;
    const url = new URL(request.url ?? '', 'http://localhost');
    return url.searchParams.get('token') ?? undefined;
  }

  /** The signed-in person, or null if they may not connect. */
  async authenticate(request: IncomingMessage): Promise<AuthUser | null> {
    const token = this.token(request);
    if (!token) return null;
    let payload: { sub?: unknown; role?: unknown };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      return null;
    }
    if (typeof payload.sub !== 'string') return null;
    if (!ROLES.includes(payload.role as AuthRole)) return null;
    const account = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { status: true, consents: { select: { id: true }, take: 1 } },
    });
    if (!account || account.status !== UserStatus.ACTIVE) return null;
    const role = payload.role as AuthRole;
    if (role === 'student' && account.consents.length === 0) return null;
    return { id: payload.sub, role };
  }
}
