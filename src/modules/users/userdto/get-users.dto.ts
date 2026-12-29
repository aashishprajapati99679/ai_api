import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class GetUsersDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  role: string;
}
