import { IsString, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { EncryptedFieldsDto } from '../../../common/dto/encrypted-fields.dto';

export class CreateWalletAdjustmentDto {
  @IsString()
  currencyCode: string;

  /** The balance the user really has; the server computes the difference. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-1_000_000_000)
  actualBalance: number;
}

export class SetWalletBalanceDto extends EncryptedFieldsDto {
  @IsOptional()
  @IsUUID()
  localId?: string;

  @IsString()
  currencyCode: string;

  @IsNumber()
  @Min(0)
  initialAmount: number;
}
