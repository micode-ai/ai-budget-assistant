import { type RequestHandler } from 'express';
export declare const DCR_BODY_LIMIT_BYTES: number;
export declare const DCR_REGISTER_PATH = "/oauth/register";
export declare function registerBodyLimit(enabled?: () => boolean): RequestHandler;
