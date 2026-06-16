import { IsString, IsOptional, IsBoolean, IsArray, IsDateString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateConsultationDraftDto {
  @IsString() @IsOptional() symptoms?: string;
  @IsString() @IsOptional() examination?: string;
  @IsString() @IsOptional() diagnosis?: string;
  @IsString() @IsOptional() advice?: string;
  @IsString() @IsOptional() notes?: string;
}

export class PrescriptionItemDto {
  @IsString() medicineName: string;
  @IsString() dosage: string;
  @IsString() frequency: string;
  @IsString() duration: string;
  @IsString() @IsOptional() route?: string;
  @IsString() @IsOptional() instructions?: string;
  @IsOptional() quantity?: number;
}

export class CreatePrescriptionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items: PrescriptionItemDto[];
}

export class FollowUpIntentDto {
  @IsBoolean() isRequired: boolean;
  
  @IsString() @IsOptional() recommendedDate?: string;
  @IsString() @IsOptional() priority?: string;
  @IsString() @IsOptional() reason?: string;
  
  @IsString() @IsOptional() noFollowUpReason?: string;
}
