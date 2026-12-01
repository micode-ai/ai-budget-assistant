import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
export declare function createDocsTestApp(): Promise<INestApplication>;
export declare function buildTestStructure(): Promise<{
    app: INestApplication;
    structure: OpenAPIObject;
}>;
