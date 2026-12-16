import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ZeusService } from './zeus.service';
import { ZeusApplyDto, ZeusPreviewDto } from './zeus.dto';

@UseGuards(AuthGuard('jwt'))
@Controller('zeus')
export class ZeusController {
  constructor(private readonly service: ZeusService) {}

  /** Consulta Zeus y muestra los cambios de precio sin guardarlos. Sin menuId = todas las cartas. */
  @Post('prices/preview')
  preview(@Body() body: ZeusPreviewDto) { return this.service.preview(body.menuId); }

  @Post('prices/apply')
  apply(@Body() body: ZeusApplyDto, @Req() req: any) { return this.service.apply(body.changes, req.user?.id); }
}
