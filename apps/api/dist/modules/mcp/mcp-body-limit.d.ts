import { type RequestHandler } from 'express';
export declare const MCP_BODY_LIMIT_BYTES: number;
export declare const MCP_PATH = "/mcp";
export declare function mcpBodyLimit(enabled?: () => boolean): RequestHandler;
