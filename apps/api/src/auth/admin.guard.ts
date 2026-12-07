import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { AUTH_COOKIE, type AuthRequest } from './auth.types.js';
import { IS_PUBLIC } from './public.decorator.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token: unknown = request.cookies?.[AUTH_COOKIE];
    if (typeof token !== 'string') throw new UnauthorizedException();

    let id: number;
    try {
      ({ sub: id } = await this.jwt.verifyAsync<{ sub: number }>(token));
    } catch {
      throw new UnauthorizedException();
    }

    // Consulta o banco para que desativar um usuário tenha efeito imediato.
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user?.ativo || user.role !== 'admin') {
      throw new UnauthorizedException();
    }

    request.user = { id: user.id, email: user.email };
    return true;
  }
}
