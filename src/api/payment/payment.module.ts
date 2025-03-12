import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentEntity } from './payment.entity';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { UserModule } from '../user/user.module';
import { ConfigModule } from '@nestjs/config';
import { SubscriptionService } from './subscription.service';
import { UserEntity } from '../user/user.entity';
import { ScheduleModule } from '@nestjs/schedule';
import { SubscriptionController } from './subscription.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentEntity, UserEntity]),
    UserModule,
    ConfigModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [PaymentController, SubscriptionController],
  providers: [
    {
      provide: PaymentService,
      useClass: PaymentService,
    },
    {
      provide: SubscriptionService,
      useFactory: (paymentService: PaymentService) => {
        return new SubscriptionService(
          paymentService.getUserRepository(),
          paymentService.getPaymentRepository(),
          paymentService,
        );
      },
      inject: [PaymentService],
    },
  ],
  exports: [PaymentService, SubscriptionService],
})
export class PaymentModule {}
