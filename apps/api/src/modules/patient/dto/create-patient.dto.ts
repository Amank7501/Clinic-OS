import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

export class CreatePatientDto {
  // Accept either fullName OR firstName+lastName (WalkInFlowModal sends firstName/lastName)
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsString()
  @IsOptional()
  firstName?: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  dateOfBirth?: string;

  @IsBoolean()
  @IsOptional()
  overrideDuplicate?: boolean;

  @IsString()
  @IsOptional()
  overrideReason?: string;
}
