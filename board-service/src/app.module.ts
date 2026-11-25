import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RequirementsEvidenceModule } from './modules/requirements-evidence/requirements-evidence.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.WORK_MONGO_URI ||
        'mongodb://dev:dev@localhost:27017/ptit_groupwork_work?authSource=admin',
    ),
    RequirementsEvidenceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
