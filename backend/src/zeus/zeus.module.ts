import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ZeusController } from './zeus.controller';
import { ZeusService } from './zeus.service';

@Module({ imports: [PrismaModule], controllers: [ZeusController], providers: [ZeusService] })
export class ZeusModule {}
