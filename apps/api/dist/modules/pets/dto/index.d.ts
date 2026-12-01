export declare class PetCategoryRuleDto {
    categoryId: string;
    kind: string;
}
export declare class CreatePetDto {
    name: string;
    species?: string;
    birthday?: string;
    nextVaccinationDate?: string;
    nextParasiteTreatmentDate?: string;
    categoryRules?: PetCategoryRuleDto[];
}
export declare class UpdatePetDto {
    name?: string;
    species?: string;
    birthday?: string | null;
    nextVaccinationDate?: string | null;
    nextParasiteTreatmentDate?: string | null;
    categoryRules?: PetCategoryRuleDto[];
}
export declare class SetPetCostDto {
    kind: string;
}
export declare class BulkPetCostDto {
    expenseIds: string[];
    kind: string;
}
