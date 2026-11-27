import { Module } from '@nestjs/common';
import { ObjectLookupController } from './controllers/object-lookup.controller';
import { ObjectLookupService } from './services/object-lookup.service';

@Module({
  controllers: [ObjectLookupController],
  providers: [ObjectLookupService],
})
export class ObjectLookupModule {}
