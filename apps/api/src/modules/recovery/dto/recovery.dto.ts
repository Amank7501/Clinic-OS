import { IsString, IsEnum, IsOptional, IsDateString } from 'class-validator';

export enum PatientOutcome {
  CONFIRMED = 'CONFIRMED',
  ASKED_TO_RESCHEDULE = 'ASKED_TO_RESCHEDULE',
  CALL_LATER = 'CALL_LATER',
  IGNORED = 'IGNORED',
  INVALID_NUMBER = 'INVALID_NUMBER',
  REFUSED = 'REFUSED',
  // Receptionist recovery page sends these two compound outcomes:
  RESOLVED = 'RESOLVED',    // Patient reached, appointment rebooked → COMPLETED status
  FAILED = 'FAILED',         // Unreachable after attempts → MISSED status
}

export class RecordOutcomeDto {
  @IsEnum(PatientOutcome)
  outcome: PatientOutcome;

  @IsString() @IsOptional()
  notes?: string;

  @IsDateString() @IsOptional()
  callbackScheduledAt?: string;
}
