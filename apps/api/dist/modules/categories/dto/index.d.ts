export declare class CreateCategoryDto {
    name: string;
    type: string;
    clientId?: string;
    icon?: string;
    color?: string;
    parentId?: string;
    systemKey?: string | null;
    nameCustomized?: boolean;
}
export declare class UpdateCategoryDto {
    name?: string;
    type?: string;
    icon?: string;
    color?: string;
    parentId?: string | null;
    systemKey?: string | null;
    nameCustomized?: boolean;
    coicopDivision?: string;
}
