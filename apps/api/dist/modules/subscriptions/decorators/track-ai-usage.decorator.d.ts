import 'reflect-metadata';
export declare const AI_FEATURE_TYPE_KEY = "aiFeatureType";
export declare const AI_COST_UNITS_KEY = "aiCostUnits";
export declare function TrackAiUsage(featureType: string, costUnits: number): (target: object, propertyKey: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
