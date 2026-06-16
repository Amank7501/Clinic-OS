import { IsString, IsNotEmpty } from 'class-validator';

export class StartConsultationDto {
  @IsString()
  @IsNotEmpty()
  appointmentId: string;
}
