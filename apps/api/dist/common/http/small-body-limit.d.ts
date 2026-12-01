import { type RequestHandler } from 'express';
export declare const SMALL_BODY_LIMIT_BYTES: number;
export declare const SMALL_BODY_PATHS: string[];
export declare function smallBodyLimit(limit?: number): RequestHandler;
