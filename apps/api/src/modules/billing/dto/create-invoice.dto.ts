import { IsString, IsNumber, IsOptional, ValidateNested, IsArray, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { FeeServiceType, AdjustmentType } from '@prisma/client';

export class InvoiceItemDto {
  @IsString() description: string;
  @IsEnum(FeeServiceType) serviceType: FeeServiceType;
  @IsNumber() quantity: number;
  @IsNumber() unitPrice: number;
}

export class InvoiceAdjustmentDto {
  @IsEnum(AdjustmentType) type: AdjustmentType;
  @IsNumber() amount: number;
  @IsString() reason: string;
  @IsString() approvedBy: string;
}

export class CreateInvoiceDto {
  @IsString() consultationId: string;
  
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items: InvoiceItemDto[];

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => InvoiceAdjustmentDto)
  adjustments?: InvoiceAdjustmentDto[];
}
