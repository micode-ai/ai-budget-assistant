import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, MaxLength } from 'class-validator';

export class KeepDuplicatesDto {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  expenseIds!: string[];
}
