import { Controller, Get } from '@nestjs/common';
import { product } from '@skynova/shared';

@Controller('health')
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: 'ok',
      service: product.name,
      timestamp: new Date().toISOString(),
    };
  }
}
