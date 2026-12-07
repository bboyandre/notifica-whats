import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';

// Verificado quando o e-mail não existe, para o tempo de resposta não revelar
// quais e-mails estão cadastrados.
const dummyHash = hashPassword('senha-inexistente');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, senha: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const ok = await verifyPassword(
      user?.senhaHash ?? (await dummyHash),
      senha,
    );
    if (!user || !ok || !user.ativo || user.role !== 'admin') {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    return this.jwt.signAsync({ sub: user.id });
  }
}
