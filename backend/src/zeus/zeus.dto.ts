import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, Min, ValidateNested } from 'class-validator';

export class ZeusPreviewDto {
  @IsOptional() @IsInt() menuId?: number;
}

export class ZeusChangeDto {
  @IsInt() priceId!: number;
  @IsNumber() @Min(0) value!: number;
}

export class ZeusApplyDto {
  @IsArray() @ArrayMaxSize(5000) @ValidateNested({ each: true }) @Type(() => ZeusChangeDto)
  changes!: ZeusChangeDto[];
}
