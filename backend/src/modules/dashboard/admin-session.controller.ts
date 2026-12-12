import {
  BadRequestException,
  Body,
  Controller,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { loginLimit, requestWindowMs } from '../../http/throttle';
import { issueAdminToken, readAdminSettings, sameSecret } from './admin-auth';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200),
});

@Controller('admin')
export class AdminSessionController {
  @Throttle({ default: { limit: loginLimit, ttl: requestWindowMs } })
  @Post('session')
  login(@Body() body: unknown): { token: string; expiresAt: string } {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid admin login');
    const settings = readAdminSettings();
    if (!settings.configured) {
      throw new ServiceUnavailableException('Admin auth is not configured');
    }
    const userMatches = sameSecret(parsed.data.username, settings.user);
    const passwordMatches = sameSecret(parsed.data.password, settings.password);
    if (!userMatches || !passwordMatches) throw new UnauthorizedException('Invalid admin login');
    return issueAdminToken(settings);
  }
}
