import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsIn,
  IsDateString,
  Min,
  Max,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const BILLING_CYCLES = ['monthly', 'yearly', 'quarterly', 'weekly'] as const;
type BillingCycle = (typeof BILLING_CYCLES)[number];

export const POLICY_TYPES = ['home', 'health', 'life', 'travel', 'pet', 'car', 'other'] as const;
type PolicyType = (typeof POLICY_TYPES)[number];

export class CreateUserSubscriptionDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsNumber()
  @Min(0)
  amount: number;

  @IsString()
  @MaxLength(10)
  currencyCode: string;

  @IsIn(BILLING_CYCLES)
  billingCycle: BillingCycle;

  @IsDateString()
  nextRenewalDate: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  detectedFrom?: string;

  @IsOptional()
  @IsIn(POLICY_TYPES)
  policyType?: PolicyType | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  policyNumber?: string | null;

  @IsOptional()
  @IsDateString()
  policyRenewalDate?: string | null;

  /** The vehicle a car policy insures; null unlinks. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicleId?: string | null;
}

export class UpdateUserSubscriptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currencyCode?: string;

  @IsOptional()
  @IsIn(BILLING_CYCLES)
  billingCycle?: BillingCycle;

  @IsOptional()
  @IsDateString()
  nextRenewalDate?: string;

  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsDateString()
  cancelledAt?: string;

  @IsOptional()
  @IsIn(POLICY_TYPES)
  policyType?: PolicyType | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  policyNumber?: string | null;

  @IsOptional()
  @IsDateString()
  policyRenewalDate?: string | null;

  /** The vehicle a car policy insures; null unlinks. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicleId?: string | null;
}

export const CLAIM_STATUSES = ['sent', 'paid', 'rejected'] as const;
type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export class CreateInsuranceClaimDto {
  @IsDateString()
  date: string;

  @IsNumber()
  @Min(0.01)
  @Max(9999999999)
  amount: number;

  @IsOptional()
  @IsIn(CLAIM_STATUSES)
  status?: ClaimStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  incomeId?: string | null;
}

// `ValidateIf`, not `IsOptional`, on the required columns: an explicit null must be refused.
export class UpdateInsuranceClaimDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsDateString()
  date?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsNumber()
  @Min(0.01)
  @Max(9999999999)
  amount?: number;

  @ValidateIf((_, v) => v !== undefined)
  @IsIn(CLAIM_STATUSES)
  status?: ClaimStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  incomeId?: string | null;
}
