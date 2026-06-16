import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateVitalsDto {
  @IsNumber() @IsOptional() weight?: number;
  @IsNumber() @IsOptional() height?: number;
  @IsNumber() @IsOptional() bpSystolic?: number;
  @IsNumber() @IsOptional() bpDiastolic?: number;
  @IsNumber() @IsOptional() heartRate?: number;
  @IsNumber() @IsOptional() temperature?: number;
  @IsNumber() @IsOptional() oxygenSat?: number;
  @IsNumber() @IsOptional() bloodGlucose?: number;
  @IsString() @IsOptional() notes?: string;
}
