import { Module } from '@nestjs/common';
import { AdminCoursesController } from './controllers/admin-courses.controller';
import { AdminProgramsController } from './controllers/admin-programs.controller';
import { AdminInstructorsController } from './controllers/admin-instructors.controller';
import { AdminUsersController } from './controllers/admin-users.controller';
import { AdminStatsController } from './controllers/admin-stats.controller';
import { AdminPaymentsController } from './controllers/admin-payments.controller';
import { AdminPayoutSettingsController } from './controllers/admin-payout-settings.controller';
import { AdminRagController } from './controllers/admin-rag.controller';
import { AdminCoursesService } from './services/admin-courses.service';
import { AdminProgramsService } from './services/admin-programs.service';
import { AdminInstructorsService } from './services/admin-instructors.service';
import { AdminUsersService } from './services/admin-users.service';
import { AdminStatsService } from './services/admin-stats.service';
import { PaymentsModule } from '../payments/payments.module';
import { RagModule } from '../rag/rag.module';

@Module({
  imports: [PaymentsModule, RagModule],
  controllers: [
    AdminCoursesController,
    AdminProgramsController,
    AdminInstructorsController,
    AdminUsersController,
    AdminStatsController,
    AdminPaymentsController,
    AdminPayoutSettingsController,
    AdminRagController,
  ],
  providers: [
    AdminCoursesService,
    AdminProgramsService,
    AdminInstructorsService,
    AdminUsersService,
    AdminStatsService,
  ],
})
export class AdminModule {}
