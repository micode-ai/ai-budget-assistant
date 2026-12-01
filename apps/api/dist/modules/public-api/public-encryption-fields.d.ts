export declare const PUBLIC_TIER1_FIELDS: {
    readonly expense: {
        readonly nulled: {
            readonly description: "description";
            readonly notes: "notes";
            readonly merchant: "merchant";
            readonly locationName: "location.name";
        };
        readonly notExposed: readonly ["receiptUrl", "receiptImageBase64", "debtContactName"];
    };
    readonly income: {
        readonly nulled: {
            readonly description: "description";
            readonly notes: "notes";
        };
        readonly notExposed: readonly ["debtContactName"];
    };
    readonly budget: {
        readonly nulled: {
            readonly name: "name";
        };
        readonly notExposed: readonly [];
    };
    readonly expense_item: {
        readonly nulled: {
            readonly description: "items.description";
        };
        readonly notExposed: readonly [];
    };
    readonly tag: {
        readonly nulled: {
            readonly name: "tags.name";
        };
        readonly notExposed: readonly [];
    };
    readonly project: {
        readonly nulled: {
            readonly name: "project.name";
        };
        readonly notExposed: readonly ["description"];
    };
    readonly category: {
        readonly nulled: {
            readonly name: "name";
        };
        readonly notExposed: readonly [];
    };
};
export declare const EXPENSE_TIER1_ENCRYPTED_FIELDS: readonly string[];
export declare const CATEGORY_TIER1_ENCRYPTED_FIELDS: readonly string[];
export declare const INCOME_TIER1_ENCRYPTED_FIELDS: readonly string[];
export declare const BUDGET_TIER1_ENCRYPTED_FIELDS: readonly string[];
export declare const ANALYTICS_BY_CATEGORY_TIER1_ENCRYPTED_FIELDS: readonly string[];
