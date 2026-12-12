import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { readAdminSettings, verifyAdminToken } from './admin-auth';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!readAdminSettings().configured) {
      throw new ServiceUnavailableException('Admin auth is not configured');
    }
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!verifyAdminToken(token)) throw new UnauthorizedException('Admin session required');
    return true;
  }
}
