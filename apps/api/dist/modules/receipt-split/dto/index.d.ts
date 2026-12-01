import type { SplitParticipantInput, ReassignSplitItemInput } from '@budget/shared-types';
export declare class SplitParticipantInputDto implements SplitParticipantInput {
    name: string;
    itemIds?: string[];
    itemShareBp?: Record<string, number>;
}
export declare class CreateSplitDto {
    participants: SplitParticipantInputDto[];
    mode: 'items' | 'equal';
}
export declare class ReassignSplitItemDto implements ReassignSplitItemInput {
    participantIds: string[];
}
export declare class FlagSplitItemDto {
    itemId?: string;
    note?: string;
}
