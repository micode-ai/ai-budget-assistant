import { IsString, IsNumber, IsPositive, IsOptional, MaxLength, IsInt, Min, Max, IsUrl } from 'class-validator';

export class CreateWishlistItemApiDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  price: number;

  @IsString()
  @MaxLength(10)
  currency: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2000)
  url?: string;

  /** 24 / 168 / 720 presets, or a custom 1..8760 (one year). */
  @IsInt()
  @Min(1)
  @Max(8760)
  waitHours: number;
}
