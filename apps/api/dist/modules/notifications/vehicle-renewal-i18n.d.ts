type Kind = 'insurance' | 'inspection' | 'service';
export declare function vehicleRenewalTitle(lang: string, p: {
    name: string;
    kind: Kind;
    days: number;
}): string;
export declare function vehicleRenewalBody(lang: string, p: {
    kind: Kind;
}): string;
export declare function vehicleServiceOdometerTitle(lang: string, p: {
    name: string;
}): string;
export declare function vehicleServiceOdometerBody(lang: string, p: {
    km: number;
}): string;
export {};
