import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { AssistantController } from './assistant.controller';

@Module({
  imports: [InventoryModule],
  controllers: [AssistantController],
})
export class AssistantModule {}
