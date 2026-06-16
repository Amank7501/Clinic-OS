import { IsNumber, IsEnum, IsString, IsOptional, ValidateNested, IsArray, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '@prisma/client';

export class PaymentSessionItemDto {
  @IsNumber()
  @Min(1)
  amount: number;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsString() @IsOptional() referenceId?: string;
  @IsString() @IsOptional() notes?: string;
  @IsString() @IsOptional() idempotencyKey?: string;
}

export class SplitPaymentSessionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentSessionItemDto)
  payments: PaymentSessionItemDto[];
}
