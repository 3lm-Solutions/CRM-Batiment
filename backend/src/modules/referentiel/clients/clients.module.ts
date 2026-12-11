import { Module } from '@nestjs/common';
import { ClientProduitsController, ClientProduitsService } from './client-produits';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';

@Module({
  controllers: [ClientProduitsController, ClientsController],
  providers: [ClientsService, ClientProduitsService],
  exports: [ClientsService],
})
export class ClientsModule {}
