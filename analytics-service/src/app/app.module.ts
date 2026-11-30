import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CommonModule } from '../common/common.module';
import { AnalysisModule } from '../modules/analysis/analysis.module';
import { DashboardModule } from '../modules/dashboard/dashboard.module';
import { ReportsModule } from '../modules/reports/reports.module';

@Module({
  imports: [
    CommonModule,

    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGO_URI'),
        serverSelectionTimeoutMS: 5000,
      }),
    }),
    MongooseModule.forRootAsync({
      connectionName: 'work',
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri:
          configService.get<string>('WORK_MONGO_URI') ||
          'mongodb://dev:dev@localhost:27017/ptit_groupwork_work?authSource=admin',
        serverSelectionTimeoutMS: 1500,
      }),
    }),
    DashboardModule,
    ReportsModule,
    AnalysisModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
