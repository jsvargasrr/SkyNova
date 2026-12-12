import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { product } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getHealth() {
    return {
      status: 'ok',
      service: product.name,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async ready() {
    const timestamp = new Date().toISOString();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        service: product.name,
        database: 'up',
        timestamp,
      };
    } catch {
      throw new HttpException(
        {
          status: 'error',
          service: product.name,
          database: 'down',
          timestamp,
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
