export interface LocationInput {
    lat: number;
    lng: number;
    name?: string;
}
export declare function buildLocationColumns(location: LocationInput | null | undefined): {
    locationLat: number | null | undefined;
    locationLng: number | null | undefined;
    locationName: string | null | undefined;
};
