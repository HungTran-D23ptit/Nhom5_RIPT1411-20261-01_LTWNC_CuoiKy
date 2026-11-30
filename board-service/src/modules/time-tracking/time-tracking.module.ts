import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WorkSharedModule } from '../work-shared/work-shared.module';
import { TimeTrackingController } from './controllers/time-tracking.controller';
import { TimeEntryEntity, TimeEntrySchema } from './schemas/time-entry.schema';
import { TimeTrackingService } from './services/time-tracking.service';

@Module({
  imports: [
    WorkSharedModule,
    MongooseModule.forFeature([{ name: TimeEntryEntity.name, schema: TimeEntrySchema }]),
  ],
  controllers: [TimeTrackingController],
  providers: [TimeTrackingService],
})
export class TimeTrackingModule {}
