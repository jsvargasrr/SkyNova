import { Controller, Get, UseGuards } from '@nestjs/common';
import type { ActivityEntry } from '@skynova/shared';
import { ActivityQuery } from './activity.query';
import { AdminAuthGuard } from './admin-auth.guard';

@Controller('admin/activity')
@UseGuards(AdminAuthGuard)
export class ActivityController {
  constructor(private readonly activity: ActivityQuery) {}

  @Get()
  list(): Promise<ActivityEntry[]> {
    return this.activity.recent();
  }
}
