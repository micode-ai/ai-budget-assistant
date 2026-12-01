import type { SettleMethod, UserPaymentMethod, ReplaceUserPaymentMethodsDto as ReplaceUserPaymentMethodsShape, UpdateVoiceDigestDto as UpdateVoiceDigestDtoShape, VoiceDigestChannel } from '@budget/shared-types';
export declare class UserPaymentMethodItemDto implements UserPaymentMethod {
    method: SettleMethod;
    handle: string;
}
export declare class ReplaceUserPaymentMethodsDto implements ReplaceUserPaymentMethodsShape {
    paymentMethods: UserPaymentMethodItemDto[];
}
export declare class UpdateVoiceDigestDto implements UpdateVoiceDigestDtoShape {
    enabled?: boolean;
    day?: number;
    hour?: number;
    channel?: VoiceDigestChannel;
}
